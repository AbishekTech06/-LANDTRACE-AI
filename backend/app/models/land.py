from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import GeoGeometry


class LandRecord(Base):
    """Land parcel registry record owned by a citizen with spatial footprint."""

    __tablename__ = "land_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    survey_number: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    subdivision_number: Mapped[Optional[str]] = mapped_column(String(32), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    district: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    taluk: Mapped[str] = mapped_column(String(80), nullable=False)
    village: Mapped[str] = mapped_column(String(120), nullable=False)
    extent_acres: Mapped[float] = mapped_column(Float, nullable=False)
    extent_hectares: Mapped[float] = mapped_column(Float, nullable=False)
    land_type: Mapped[str] = mapped_column(String(40), nullable=False, default="agricultural")
    ownership_summary: Mapped[str] = mapped_column(String(240), nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", index=True
    )
    risk_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.12)
    risk_level: Mapped[str] = mapped_column(String(24), nullable=False, default="low", index=True)
    is_synthetic_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    official_boundary_source: Mapped[str] = mapped_column(
        String(120), nullable=False, default="user_submitted"
    )
    geometry: Mapped[str] = mapped_column(
        GeoGeometry(geometry_type="GEOMETRY", srid=4326),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class LandDocument(Base):
    """Submitted supporting document with binary storage metadata and AI intelligence fields."""

    __tablename__ = "land_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    land_record_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="SET NULL"), nullable=True, index=True
    )
    uploaded_by_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    document_type: Mapped[str] = mapped_column(String(64), nullable=False, default="unclassified")
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    original_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    mime_type: Mapped[str] = mapped_column(
        String(120), nullable=False, default="application/pdf"
    )
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=1024)
    document_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)

    # Storage abstraction metadata (never exposed as public filesystem paths)
    storage_backend: Mapped[str] = mapped_column(String(32), nullable=False, default="local")
    storage_key: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)

    # Phase 03 summary + Phase 04 intelligence fields
    extracted_fields: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    comparison_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review"
    )
    processing_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="uploaded", index=True
    )
    predicted_document_type: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    classification_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    classification_explanation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    raw_ocr_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ocr_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    detected_languages: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    review_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="unreviewed", index=True
    )

    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
