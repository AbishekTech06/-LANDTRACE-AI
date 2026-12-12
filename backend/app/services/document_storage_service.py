import hashlib
import io
import os
import re
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Set, Tuple

import fitz  # PyMuPDF
from fastapi import HTTPException, status
from PIL import Image, UnidentifiedImageError

from app.core.config import Settings

ALLOWED_EXTENSIONS: Dict[str, str] = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".tiff": "image/tiff",
    ".tif": "image/tiff",
}

ALLOWED_MIME_TYPES: Set[str] = set(ALLOWED_EXTENSIONS.values())


@dataclass
class ValidatedUpload:
    original_filename: str
    safe_extension: str
    mime_type: str
    size_bytes: int
    sha256_hex: str
    content: bytes


class DocumentStorageBackend(ABC):
    """Configurable binary document storage abstraction (Local / S3-compatible)."""

    backend_name: str

    @abstractmethod
    def save_bytes(self, storage_key: str, data: bytes) -> str:
        """Persist binary bytes under an opaque server-side storage_key."""

    @abstractmethod
    def read_bytes(self, storage_key: str) -> bytes:
        """Read binary bytes for authorized preview/processing."""

    @abstractmethod
    def delete(self, storage_key: str) -> None:
        """Remove stored object."""


class LocalDocumentStorage(DocumentStorageBackend):
    backend_name = "local"

    def __init__(self, base_dir: str) -> None:
        self.base_dir = Path(base_dir).expanduser().resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _safe_resolve(self, storage_key: str) -> Path:
        if not storage_key or storage_key.startswith(("/", "\\")) or ".." in Path(storage_key).parts:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid storage key.",
            )
        candidate = (self.base_dir / storage_key).resolve()
        if self.base_dir != candidate and self.base_dir not in candidate.parents:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Path traversal attempt blocked.",
            )
        return candidate

    def save_bytes(self, storage_key: str, data: bytes) -> str:
        target = self._safe_resolve(storage_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return storage_key

    def read_bytes(self, storage_key: str) -> bytes:
        target = self._safe_resolve(storage_key)
        if not target.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Stored binary document could not be located.",
            )
        return target.read_bytes()

    def delete(self, storage_key: str) -> None:
        target = self._safe_resolve(storage_key)
        if target.exists():
            target.unlink()


class S3CompatibleDocumentStorage(DocumentStorageBackend):
    """S3-compatible storage adapter (supports AWS S3 and Supabase Storage S3)."""

    backend_name = "s3"

    def __init__(
        self,
        bucket: str,
        endpoint_url: str | None,
        region: str,
        access_key_id: str | None = None,
        secret_access_key: str | None = None,
        key_prefix: str = "documents",
    ) -> None:
        if not bucket:
            raise ValueError("S3_BUCKET must be configured when STORAGE_BACKEND=s3.")
        try:
            import boto3  # type: ignore[import-not-found]
            from botocore.config import Config  # type: ignore[import-not-found]
        except ImportError as exc:
            raise RuntimeError(
                "boto3 is required when STORAGE_BACKEND=s3. Install boto3 or switch STORAGE_BACKEND=local."
            ) from exc
        self.bucket = bucket
        self.key_prefix = key_prefix.strip("/")
        client_kwargs: Dict[str, object] = {
            "endpoint_url": endpoint_url or None,
            "region_name": region,
        }
        if endpoint_url:
            client_kwargs["config"] = Config(s3={"addressing_style": "path"})
        if access_key_id and secret_access_key:
            client_kwargs["aws_access_key_id"] = access_key_id
            client_kwargs["aws_secret_access_key"] = secret_access_key
        self.client = boto3.client("s3", **client_kwargs)

    def _full_key(self, storage_key: str) -> str:
        clean = storage_key.lstrip("/")
        if self.key_prefix and not clean.startswith(f"{self.key_prefix}/"):
            return f"{self.key_prefix}/{clean}"
        return clean

    def save_bytes(self, storage_key: str, data: bytes) -> str:
        full_key = self._full_key(storage_key)
        self.client.put_object(Bucket=self.bucket, Key=full_key, Body=data)
        return full_key

    def read_bytes(self, storage_key: str) -> bytes:
        from botocore.exceptions import ClientError  # type: ignore[import-not-found]

        full_key = self._full_key(storage_key)
        try:
            response = self.client.get_object(Bucket=self.bucket, Key=full_key)
            return response["Body"].read()
        except ClientError as exc:
            code = str(exc.response.get("Error", {}).get("Code", ""))
            if code in {"NoSuchKey", "404", "NotFound"}:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Stored binary document could not be located in object storage.",
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to retrieve document from object storage.",
            ) from exc

    def delete(self, storage_key: str) -> None:
        full_key = self._full_key(storage_key)
        self.client.delete_object(Bucket=self.bucket, Key=full_key)


def get_storage_backend(settings: Settings) -> DocumentStorageBackend:
    if settings.storage_backend.lower() == "s3":
        return S3CompatibleDocumentStorage(
            bucket=settings.s3_bucket or "",
            endpoint_url=settings.s3_endpoint_url,
            region=settings.s3_region,
            access_key_id=settings.s3_access_key_id,
            secret_access_key=settings.s3_secret_access_key,
            key_prefix=settings.s3_key_prefix,
        )
    return LocalDocumentStorage(settings.local_storage_dir)


async def read_upload_with_limit(upload_file: object, max_size_bytes: int) -> bytes:
    """Read an UploadFile incrementally so oversized payloads abort early before full buffering."""
    chunks: list[bytes] = []
    total = 0
    chunk_size = 256 * 1024
    while True:
        chunk = await upload_file.read(chunk_size)  # type: ignore[attr-defined]
        if not chunk:
            break
        total += len(chunk)
        if total > max_size_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {max_size_bytes // (1024 * 1024)} MB.",
            )
        chunks.append(chunk)
    return b"".join(chunks)


def sanitize_filename(raw_name: str) -> str:
    base = os.path.basename((raw_name or "document").replace("\\", "/"))
    cleaned = re.sub(r"[^A-Za-z0-9._\- ]+", "_", base).strip()
    return cleaned[:200] or "document"


def build_storage_key(user_id: int, safe_extension: str) -> str:
    now = datetime.now(timezone.utc)
    return f"{now.strftime('%Y/%m')}/u{user_id}/{uuid.uuid4().hex}{safe_extension}"


def _detect_signature(content: bytes) -> Tuple[str, str]:
    """Inspect magic bytes to detect true binary format regardless of filename extension."""
    if content.startswith(b"%PDF-"):
        return ".pdf", "application/pdf"
    if content.startswith(b"\xff\xd8\xff"):
        return ".jpg", "image/jpeg"
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png", "image/png"
    if content.startswith(b"II*\x00") or content.startswith(b"MM\x00*"):
        return ".tiff", "image/tiff"
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported or invalid binary file signature. Allowed formats: PDF, JPG, JPEG, PNG, TIFF.",
    )


def validate_and_inspect_upload(
    *,
    filename: str,
    content: bytes,
    max_size_bytes: int,
) -> ValidatedUpload:
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > max_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {max_size_bytes // (1024 * 1024)} MB.",
        )

    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Allowed formats: PDF, JPG, JPEG, PNG, TIFF.",
        )

    sig_ext, sig_mime = _detect_signature(content)
    expected_mime = ALLOWED_EXTENSIONS[ext]
    if sig_mime != expected_mime:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"File signature ({sig_mime}) does not match extension '{ext}' ({expected_mime}). "
                "Possible file spoofing or corruption detected."
            ),
        )

    # Structural verification to reject malformed/corrupted PDFs or images
    if sig_mime == "application/pdf":
        try:
            doc = fitz.open(stream=content, filetype="pdf")
            if doc.page_count < 1:
                raise ValueError("PDF contains zero pages.")
            doc.close()
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Malformed PDF file: {exc}",
            ) from exc
    else:
        try:
            with Image.open(io.BytesIO(content)) as img:
                img.verify()
        except (UnidentifiedImageError, Exception) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Malformed image file: {exc}",
            ) from exc

    digest = hashlib.sha256(content).hexdigest()
    return ValidatedUpload(
        original_filename=safe_name,
        safe_extension=sig_ext,
        mime_type=sig_mime,
        size_bytes=len(content),
        sha256_hex=digest,
        content=content,
    )
