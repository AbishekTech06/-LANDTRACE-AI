import json
import secrets
from functools import lru_cache
from pathlib import Path
from typing import Annotated, List, Optional

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parents[2]
_ROOT_DIR = _BACKEND_DIR.parent


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=(_ROOT_DIR / ".env", _BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "LandTrace AI"
    app_env: str = "development"
    app_version: str = "0.4.0"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    cors_origins: Annotated[List[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "https://landtrace-ai.vercel.app",
    ]

    # Security / JWT (ephemeral random secret generated if unset in non-production)
    jwt_secret_key: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    remember_me_refresh_days: int = 30
    password_reset_token_expire_minutes: int = 30

    # Database
    database_url: str = "postgresql+psycopg://landtrace:landtrace_dev_password@localhost:5432/landtrace"
    allow_sqlite_fallback: bool = True
    sqlite_fallback_url: str = "sqlite:///./data/landtrace_fallback.db"
    db_connect_timeout_seconds: int = 2
    default_srid: int = 4326
    enable_demo_seeding: bool = False

    # Phase 04: Document Storage Abstraction (Local & S3-compatible / Supabase Storage)
    storage_backend: str = "local"
    local_storage_dir: str = "./storage/documents"
    max_upload_size_bytes: int = 15 * 1024 * 1024  # 15 MB
    s3_bucket: Optional[str] = None
    s3_endpoint_url: Optional[str] = None
    s3_region: str = "ap-south-1"
    s3_access_key_id: Optional[str] = None
    s3_secret_access_key: Optional[str] = None
    s3_key_prefix: str = "documents"

    # Phase 04: Multilingual OCR & Duplicate Detection Thresholds
    tesseract_cmd: Optional[str] = None
    ocr_default_languages: str = "tam+eng+hin"
    duplicate_near_threshold: float = 0.78
    duplicate_related_threshold: float = 0.45

    # Phase 06 & 12: Rate Limiting & Privacy-First AI Land Assistant
    rate_limit_enabled: bool = True
    rate_limit_auth_per_minute: int = 30
    rate_limit_upload_per_minute: int = 25
    rate_limit_ai_per_minute: int = 30
    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-3.5-flash-lite"
    ai_external_enabled: bool = True
    ai_timeout_seconds: int = 20

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> List[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                raw_list = [str(origin) for origin in json.loads(stripped)]
            else:
                raw_list = stripped.split(",")
        elif isinstance(value, list):
            raw_list = [str(origin) for origin in value]
        else:
            raw_list = ["http://localhost:5173", "https://landtrace-ai.vercel.app"]

        cleaned: List[str] = []
        for origin in raw_list:
            normalized = origin.strip().rstrip("/")
            if not normalized:
                continue
            if normalized == "*":
                raise ValueError("Wildcard '*' cannot be used in CORS_ORIGINS when credentials are enabled.")
            if normalized not in cleaned:
                cleaned.append(normalized)
        return cleaned

    @model_validator(mode="after")
    def validate_production_secret(self) -> "Settings":
        if self.app_env.lower() == "production":
            if len(self.jwt_secret_key.strip()) < 32:
                raise ValueError("JWT_SECRET_KEY must be at least 32 characters in production.")
            if "https://landtrace-ai.vercel.app" not in self.cors_origins:
                self.cors_origins.append("https://landtrace-ai.vercel.app")
        if not self.jwt_secret_key.strip():
            self.jwt_secret_key = secrets.token_urlsafe(48)
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
