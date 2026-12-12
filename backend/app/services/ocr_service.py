import io
import logging
import shutil
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import cv2
import fitz  # PyMuPDF
import numpy as np
import pytesseract
from PIL import Image, ImageOps

from app.core.config import Settings

logger = logging.getLogger("landtrace.ocr")

_RAPIDOCR_ENGINE: Any = None


def _get_rapidocr() -> Any:
    global _RAPIDOCR_ENGINE
    if _RAPIDOCR_ENGINE is None:
        from rapidocr_onnxruntime import RapidOCR

        _RAPIDOCR_ENGINE = RapidOCR()
    return _RAPIDOCR_ENGINE


def _find_tesseract_binary(settings: Settings) -> Optional[str]:
    if settings.tesseract_cmd and shutil.which(settings.tesseract_cmd):
        return settings.tesseract_cmd
    return shutil.which("tesseract")


def get_ocr_capabilities(settings: Settings) -> Dict[str, Any]:
    """Inspect active OCR backends and installed language packs without fabricating availability."""
    tesseract_bin = _find_tesseract_binary(settings)
    tesseract_langs: List[str] = []
    if tesseract_bin:
        pytesseract.pytesseract.tesseract_cmd = tesseract_bin
        try:
            tesseract_langs = pytesseract.get_languages(config="")
        except Exception:
            tesseract_langs = []

    rapidocr_available = False
    try:
        import rapidocr_onnxruntime  # noqa: F401

        rapidocr_available = True
    except ImportError:
        rapidocr_available = False

    paddleocr_available = False
    try:
        import paddleocr  # type: ignore[import-not-found] # noqa: F401

        paddleocr_available = True
    except ImportError:
        paddleocr_available = False

    missing_items: List[str] = []
    if not tesseract_bin:
        missing_items.append(
            "Tesseract OCR binary (with eng, tam, hin traineddata) is not installed on host PATH."
        )
    else:
        for req_lang in ("eng", "tam", "hin"):
            if req_lang not in tesseract_langs:
                missing_items.append(f"Tesseract language pack '{req_lang}' is missing.")

    return {
        "tesseract_available": bool(tesseract_bin),
        "tesseract_languages": tesseract_langs,
        "rapidocr_available": rapidocr_available,
        "paddleocr_available": paddleocr_available,
        "pymupdf_available": True,
        "opencv_available": True,
        "missing_requirements": missing_items,
    }


def detect_languages_in_text(text: str) -> List[str]:
    """Detect Tamil, Hindi (Devanagari), and English scripts from extracted Unicode text."""
    if not text or not text.strip():
        return []
    langs: List[str] = []
    if any("\u0B80" <= ch <= "\u0BFF" for ch in text):
        langs.append("ta")
    if any("\u0900" <= ch <= "\u097F" for ch in text):
        langs.append("hi")
    if any(("a" <= ch <= "z") or ("A" <= ch <= "Z") for ch in text):
        langs.append("en")
    return langs or ["unknown"]


@dataclass
class PreprocessedImage:
    png_bytes: bytes
    rgb_array: np.ndarray
    metrics: Dict[str, Any]


def preprocess_image_bytes(image_bytes: bytes) -> PreprocessedImage:
    """Apply EXIF orientation correction, upscaling, noise removal, CLAHE contrast, and deskewing."""
    with Image.open(io.BytesIO(image_bytes)) as pil_img:
        transposed = ImageOps.exif_transpose(pil_img)
        rgb = transposed.convert("RGB")
        arr = np.array(rgb)

    orig_h, orig_w = arr.shape[:2]
    steps = ["exif_orientation_check"]

    # Upscale small scans to improve OCR character resolution
    if orig_w < 1000:
        scale = min(2.0, 1200.0 / max(orig_w, 1))
        arr = cv2.resize(arr, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        steps.append("bicubic_upscale")

    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    steps.append("grayscale")

    # Noise removal preserving stroke edges
    denoised = cv2.bilateralFilter(gray, d=5, sigmaColor=40, sigmaSpace=40)
    steps.append("bilateral_denoise")

    # CLAHE contrast enhancement
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
    enhanced = clahe.apply(denoised)
    steps.append("clahe_contrast")

    # Estimate skew angle from foreground pixels
    thresh = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
    coords = np.column_stack(np.where(thresh > 0))
    deskew_angle = 0.0
    if len(coords) > 40:
        angle = cv2.minAreaRect(coords)[-1]
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle
        if 0.4 < abs(angle) < 15.0:
            deskew_angle = float(round(angle, 2))
            h, w = enhanced.shape[:2]
            center = (w // 2, h // 2)
            matrix = cv2.getRotationMatrix2D(center, deskew_angle, 1.0)
            enhanced = cv2.warpAffine(
                enhanced, matrix, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE
            )
            steps.append("affine_deskew")

    enhanced_rgb = cv2.cvtColor(enhanced, cv2.COLOR_GRAY2RGB)
    success, encoded = cv2.imencode(".png", enhanced)
    png_bytes = encoded.tobytes() if success else image_bytes

    return PreprocessedImage(
        png_bytes=png_bytes,
        rgb_array=enhanced_rgb,
        metrics={
            "original_width": int(orig_w),
            "original_height": int(orig_h),
            "processed_width": int(enhanced.shape[1]),
            "processed_height": int(enhanced.shape[0]),
            "deskew_angle_deg": deskew_angle,
            "steps_applied": steps,
        },
    )


@dataclass
class OcrPageResult:
    page_number: int
    ocr_engine: str
    raw_text: str
    confidence: float
    detected_language: str
    low_confidence_flag: bool
    preprocessing_metrics: Dict[str, Any] = field(default_factory=dict)


@dataclass
class OcrDocumentResult:
    status: str  # completed | dependency_missing | failed
    engine_used: str
    pages: List[OcrPageResult]
    full_text: str
    average_confidence: float
    detected_languages: List[str]
    preprocessing_applied: List[str]
    dependency_warning: Optional[str] = None
    error_message: Optional[str] = None


def _run_tesseract_on_image(
    rgb_array: np.ndarray,
    *,
    tesseract_bin: str,
    requested_langs: str,
    available_langs: List[str],
) -> tuple[str, float, Optional[str]]:
    pytesseract.pytesseract.tesseract_cmd = tesseract_bin
    wanted = [l.strip() for l in requested_langs.split("+") if l.strip()]
    usable = [l for l in wanted if not available_langs or l in available_langs]
    missing = [l for l in wanted if available_langs and l not in available_langs]
    lang_arg = "+".join(usable) if usable else "eng"

    data = pytesseract.image_to_data(
        rgb_array, lang=lang_arg, output_type=pytesseract.Output.DICT
    )
    words: List[str] = []
    confs: List[float] = []
    for txt, conf in zip(data.get("text", []), data.get("conf", [])):
        cleaned = str(txt).strip()
        if cleaned:
            words.append(cleaned)
        try:
            c_val = float(conf)
            if c_val >= 0:
                confs.append(c_val / 100.0)
        except (TypeError, ValueError):
            pass

    avg_conf = round(sum(confs) / len(confs), 3) if confs else 0.0
    warning = (
        f"Missing Tesseract traineddata packs: {', '.join(missing)}."
        if missing
        else None
    )
    return " ".join(words), avg_conf, warning


def _run_rapidocr_on_image(rgb_array: np.ndarray) -> tuple[str, float]:
    engine = _get_rapidocr()
    result, _elapsed = engine(rgb_array)
    if not result:
        return "", 0.0
    lines: List[str] = []
    confs: List[float] = []
    for item in result:
        if len(item) >= 3:
            text_val = str(item[1]).strip()
            try:
                conf_val = float(item[2])
            except (TypeError, ValueError):
                conf_val = 0.0
            if text_val:
                lines.append(text_val)
                confs.append(conf_val)
    avg_conf = round(sum(confs) / len(confs), 3) if confs else 0.0
    return "\n".join(lines), avg_conf


def _ocr_single_raster(
    image_bytes: bytes,
    *,
    page_number: int,
    preferred_engine: str,
    settings: Settings,
    caps: Dict[str, Any],
) -> tuple[OcrPageResult, Optional[str]]:
    prep = preprocess_image_bytes(image_bytes)
    tesseract_bin = _find_tesseract_binary(settings)

    # Explicit engine check when user requests Tesseract directly
    if preferred_engine == "tesseract" and not tesseract_bin:
        raise RuntimeError(
            "Tesseract OCR binary is not installed on this host. Install Tesseract OCR (with eng, tam, hin language packs) or set TESSERACT_CMD."
        )

    if preferred_engine in ("auto", "tesseract") and tesseract_bin:
        text, conf, warn = _run_tesseract_on_image(
            prep.rgb_array,
            tesseract_bin=tesseract_bin,
            requested_langs=settings.ocr_default_languages,
            available_langs=caps["tesseract_languages"],
        )
        langs = detect_languages_in_text(text)
        return (
            OcrPageResult(
                page_number=page_number,
                ocr_engine="tesseract",
                raw_text=text,
                confidence=conf,
                detected_language=",".join(langs) if langs else "unknown",
                low_confidence_flag=conf < 0.70,
                preprocessing_metrics=prep.metrics,
            ),
            warn,
        )

    if caps["rapidocr_available"]:
        text, conf = _run_rapidocr_on_image(prep.rgb_array)
        langs = detect_languages_in_text(text)
        warn = (
            "Tesseract OCR binary (with Tamil 'tam' & Hindi 'hin' packs) is not installed on this host; "
            "executed RapidOCR (PaddleOCR ONNX) for raster text recognition."
        )
        return (
            OcrPageResult(
                page_number=page_number,
                ocr_engine="rapidocr_paddle_onnx",
                raw_text=text,
                confidence=conf,
                detected_language=",".join(langs) if langs else "unknown",
                low_confidence_flag=conf < 0.70,
                preprocessing_metrics=prep.metrics,
            ),
            warn,
        )

    raise RuntimeError(
        "No raster OCR engine available. Install Tesseract OCR (`tesseract-ocr`, `tesseract-ocr-tam`, `tesseract-ocr-hin`) or `rapidocr-onnxruntime`."
    )


def run_ocr_on_document(
    *,
    binary_content: bytes,
    mime_type: str,
    preferred_engine: str,
    settings: Settings,
) -> OcrDocumentResult:
    """Execute real page-wise OCR with OpenCV preprocessing on PDF, JPG, PNG, or TIFF documents."""
    caps = get_ocr_capabilities(settings)
    pages: List[OcrPageResult] = []
    warnings: List[str] = []
    preprocessing_steps: List[str] = []

    try:
        if mime_type == "application/pdf":
            pdf_doc = fitz.open(stream=binary_content, filetype="pdf")
            try:
                for idx in range(pdf_doc.page_count):
                    page = pdf_doc.load_page(idx)
                    embedded_text = (page.get_text("text") or "").strip()
                    if len(embedded_text) >= 15:
                        langs = detect_languages_in_text(embedded_text)
                        pages.append(
                            OcrPageResult(
                                page_number=idx + 1,
                                ocr_engine="pymupdf_unicode_text",
                                raw_text=embedded_text,
                                confidence=0.98,
                                detected_language=",".join(langs) if langs else "unknown",
                                low_confidence_flag=False,
                                preprocessing_metrics={
                                    "source": "pdf_text_layer",
                                    "steps_applied": ["pdf_unicode_extract"],
                                },
                            )
                        )
                        if "pdf_unicode_extract" not in preprocessing_steps:
                            preprocessing_steps.append("pdf_unicode_extract")
                    else:
                        pix = page.get_pixmap(dpi=200)
                        png_bytes = pix.tobytes("png")
                        page_res, warn = _ocr_single_raster(
                            png_bytes,
                            page_number=idx + 1,
                            preferred_engine=preferred_engine,
                            settings=settings,
                            caps=caps,
                        )
                        pages.append(page_res)
                        if warn and warn not in warnings:
                            warnings.append(warn)
                        for s in page_res.preprocessing_metrics.get("steps_applied", []):
                            if s not in preprocessing_steps:
                                preprocessing_steps.append(s)
            finally:
                pdf_doc.close()
        else:
            # Handle single or multi-frame TIFF / PNG / JPG images
            with Image.open(io.BytesIO(binary_content)) as img:
                frame_count = getattr(img, "n_frames", 1)
                for frame_idx in range(frame_count):
                    img.seek(frame_idx)
                    buf = io.BytesIO()
                    img.convert("RGB").save(buf, format="PNG")
                    page_res, warn = _ocr_single_raster(
                        buf.getvalue(),
                        page_number=frame_idx + 1,
                        preferred_engine=preferred_engine,
                        settings=settings,
                        caps=caps,
                    )
                    pages.append(page_res)
                    if warn and warn not in warnings:
                        warnings.append(warn)
                    for s in page_res.preprocessing_metrics.get("steps_applied", []):
                        if s not in preprocessing_steps:
                            preprocessing_steps.append(s)

    except RuntimeError as dep_err:
        return OcrDocumentResult(
            status="dependency_missing",
            engine_used=preferred_engine,
            pages=[],
            full_text="",
            average_confidence=0.0,
            detected_languages=[],
            preprocessing_applied=preprocessing_steps,
            dependency_warning=str(dep_err),
            error_message=str(dep_err),
        )
    except Exception as exc:
        logger.exception("OCR processing failed: %s", exc)
        return OcrDocumentResult(
            status="failed",
            engine_used=preferred_engine,
            pages=[],
            full_text="",
            average_confidence=0.0,
            detected_languages=[],
            preprocessing_applied=preprocessing_steps,
            error_message=f"OCR execution error: {exc}",
        )

    full_text = "\n\n".join(p.raw_text for p in pages if p.raw_text).strip()
    avg_conf = (
        round(sum(p.confidence for p in pages) / len(pages), 3) if pages else 0.0
    )
    all_langs = detect_languages_in_text(full_text)
    engines_used = sorted({p.ocr_engine for p in pages})

    return OcrDocumentResult(
        status="completed",
        engine_used=",".join(engines_used) if engines_used else preferred_engine,
        pages=pages,
        full_text=full_text,
        average_confidence=avg_conf,
        detected_languages=all_langs,
        preprocessing_applied=preprocessing_steps,
        dependency_warning=" | ".join(warnings) if warnings else None,
    )
