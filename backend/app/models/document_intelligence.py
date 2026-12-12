from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DocumentProcessingJob(Base):
    """Tracks document OCR, extraction, classification, duplicate, and risk job execution."""

    __tablename__ = "document_processing_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued", index=True)
    ocr_engine: Mapped[str] = mapped_column(String(48), nullable=False, default="auto")
    pages_processed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    preprocessing_applied: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    dependency_warning: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class DocumentOcrPage(Base):
    """Stores page-wise OCR results, confidence, language detection, and preprocessing metrics."""

    __tablename__ = "document_ocr_pages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    page_number: Mapped[int] = mapped_column(Integer, nullable=False)
    ocr_engine: Mapped[str] = mapped_column(String(48), nullable=False)
    raw_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    detected_language: Mapped[str] = mapped_column(String(32), nullable=False, default="unknown")
    low_confidence_flag: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    preprocessing_metrics: Mapped[Dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class ExtractedLandField(Base):
    """Normalized extracted land entity fields with confidence, evidence, and manual corrections."""

    __tablename__ = "extracted_land_fields"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    field_key: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    field_label: Mapped[str] = mapped_column(String(120), nullable=False)
    normalized_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    original_ocr_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    corrected_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    is_low_confidence: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    source_page: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    text_evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    manually_corrected: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class DocumentComparisonResult(Base):
    """Persisted multi-document comparison report across selected documents."""

    __tablename__ = "document_comparison_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    created_by_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    document_ids: Mapped[List[int]] = mapped_column(JSON, nullable=False, default=list)
    field_matrix: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    summary: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class DuplicateMatch(Base):
    """Detected exact, near, or potentially related document matches requiring human review."""

    __tablename__ = "duplicate_matches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    source_document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    matched_document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    match_category: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    similarity_score: Mapped[float] = mapped_column(Float, nullable=False)
    match_reasons: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    review_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review"
    )
    reviewed_by_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class DocumentRiskIndicator(Base):
    """Explainable inconsistency & risk indicator (never a legal ownership determination)."""

    __tablename__ = "document_risk_indicators"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    risk_category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(24), nullable=False)
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_references: Mapped[List[Dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    ocr_confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    recommended_action: Mapped[str] = mapped_column(String(240), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class DocumentReviewHistory(Base):
    """Immutable human review & field-correction audit log for document intelligence."""

    __tablename__ = "document_review_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reviewer_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewer_email: Mapped[str] = mapped_column(String(255), nullable=False)
    reviewer_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    field_corrections: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    previous_review_status: Mapped[str] = mapped_column(String(32), nullable=False)
    new_review_status: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
