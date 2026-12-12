from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class LandRecordDuplicateCandidate(Base):
    """Potential duplicate land record pair flagged for explicit human review (never auto-merged)."""

    __tablename__ = "land_record_duplicate_candidates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    source_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    candidate_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    match_rule: Mapped[str] = mapped_column(String(64), nullable=False)
    match_reason: Mapped[str] = mapped_column(Text, nullable=False)
    confidence_score: Mapped[float] = mapped_column(Float, nullable=False)
    review_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review", index=True
    )
    merged_into_record_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("land_records.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_by_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    review_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
