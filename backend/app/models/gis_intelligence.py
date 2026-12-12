from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import GeoGeometry


class LandRecordHistory(Base):
    """Historical snapshot of a LandRecord for temporal boundary & attribute comparison."""

    __tablename__ = "land_record_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    land_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    effective_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    owner_name: Mapped[str] = mapped_column(String(240), nullable=False)
    survey_number: Mapped[str] = mapped_column(String(64), nullable=False)
    subdivision_number: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    extent_acres: Mapped[float] = mapped_column(Float, nullable=False)
    extent_hectares: Mapped[float] = mapped_column(Float, nullable=False)
    land_type: Mapped[str] = mapped_column(String(40), nullable=False)
    geometry: Mapped[str] = mapped_column(
        GeoGeometry(geometry_type="GEOMETRY", srid=4326), nullable=False
    )
    document_reference: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    source_document_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="SET NULL"), nullable=True
    )
    change_summary: Mapped[str] = mapped_column(String(300), nullable=False)
    is_synthetic_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class DocumentParcelMatch(Base):
    """Links Phase 04 extracted document data to candidate GIS LandRecords."""

    __tablename__ = "document_parcel_matches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    land_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    match_confidence: Mapped[float] = mapped_column(Float, nullable=False)
    match_status: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    is_ambiguous: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    matched_fields: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    conflicting_fields: Mapped[List[Dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    missing_fields: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    reviewed_by_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class SpatialValidationIssue(Base):
    """Detected spatial geometry validity, overlap, or projected-area discrepancy."""

    __tablename__ = "spatial_validation_issues"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    land_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    related_parcel_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="SET NULL"), nullable=True
    )
    issue_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    spatial_operation: Mapped[str] = mapped_column(String(64), nullable=False)
    calculation_details: Mapped[Dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict
    )
    evidence: Mapped[str] = mapped_column(Text, nullable=False)
    recommended_action: Mapped[str] = mapped_column(String(280), nullable=False)
    review_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="open", index=True
    )
    reviewer_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class SpatialRiskIndicator(Base):
    """Explainable spatial risk intelligence indicator (distinct from official verification)."""

    __tablename__ = "spatial_risk_indicators"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    land_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    risk_category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    spatial_evidence: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    related_document_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("land_documents.id", ondelete="SET NULL"), nullable=True
    )
    review_recommendation: Mapped[str] = mapped_column(String(280), nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review", index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
