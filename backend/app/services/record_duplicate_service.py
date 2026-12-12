import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import and_, delete, or_, select, update
from sqlalchemy.orm import Session

from app.models.gis_intelligence import (
    DocumentParcelMatch,
    LandRecordHistory,
    SpatialRiskIndicator,
    SpatialValidationIssue,
)
from app.models.governance import Notification, VerificationRequest
from app.models.land import LandDocument, LandRecord
from app.models.land_record_duplicate import LandRecordDuplicateCandidate
from app.models.user import User, UserRole
from app.services.dashboard_service import _to_land_record_read, record_audit


def normalize_survey_token(raw: Optional[str]) -> str:
    """Normalize survey/subdivision strings by removing prefixes, slashes, punctuation, and whitespace."""
    if not raw:
        return ""
    cleaned = re.sub(r"^(?:s\.?\s*f\.?\s*no\.?|survey\s*no\.?|sy\.?\s*no\.?)\s*", "", raw.strip(), flags=re.I)
    cleaned = re.sub(r"[/\\|\s._-]+", "", cleaned).lower()
    return cleaned


def _norm_location(raw: Optional[str]) -> str:
    return re.sub(r"\s+", " ", (raw or "").strip().lower())


def _accessible_records_for_scan(db: Session, current_user: User) -> List[LandRecord]:
    stmt = select(LandRecord).where(
        LandRecord.is_synthetic_demo.is_(False),
        LandRecord.verification_status != "archived_merged",
    )
    if current_user.role == UserRole.CITIZEN.value:
        stmt = stmt.where(LandRecord.owner_id == current_user.id)
    return list(db.scalars(stmt.order_by(LandRecord.id.asc())).all())


def scan_record_duplicates(db: Session, current_user: User) -> List[Dict[str, Any]]:
    """Detect potential duplicate LandRecords via normalized identifiers and shared document SHA-256."""
    records = _accessible_records_for_scan(db, current_user)
    if not records:
        return []

    record_ids = [r.id for r in records]
    # Remove unresolved pending candidates within the accessible scope before rescanning
    db.execute(
        delete(LandRecordDuplicateCandidate).where(
            LandRecordDuplicateCandidate.review_status == "pending_review",
            or_(
                LandRecordDuplicateCandidate.source_record_id.in_(record_ids),
                LandRecordDuplicateCandidate.candidate_record_id.in_(record_ids),
            ),
        )
    )

    docs = list(
        db.scalars(
            select(LandDocument).where(LandDocument.land_record_id.in_(record_ids))
        ).all()
    )
    hashes_by_record: Dict[int, set[str]] = {}
    for d in docs:
        if d.land_record_id:
            hashes_by_record.setdefault(d.land_record_id, set()).add(d.document_hash)

    existing_reviewed = list(
        db.scalars(
            select(LandRecordDuplicateCandidate).where(
                LandRecordDuplicateCandidate.review_status != "pending_review",
                LandRecordDuplicateCandidate.source_record_id.in_(record_ids),
            )
        ).all()
    )
    reviewed_pairs = {
        (min(c.source_record_id, c.candidate_record_id), max(c.source_record_id, c.candidate_record_id))
        for c in existing_reviewed
    }

    created: List[LandRecordDuplicateCandidate] = []
    for i in range(len(records)):
        rec_a = records[i]
        norm_surv_a = normalize_survey_token(rec_a.survey_number)
        norm_sub_a = normalize_survey_token(rec_a.subdivision_number)
        comp_a = (
            norm_surv_a,
            norm_sub_a,
            _norm_location(rec_a.village),
            _norm_location(rec_a.district),
        )
        hashes_a = hashes_by_record.get(rec_a.id, set())

        for j in range(i + 1, len(records)):
            rec_b = records[j]
            pair_key = (min(rec_a.id, rec_b.id), max(rec_a.id, rec_b.id))
            if pair_key in reviewed_pairs:
                continue

            norm_surv_b = normalize_survey_token(rec_b.survey_number)
            norm_sub_b = normalize_survey_token(rec_b.subdivision_number)
            comp_b = (
                norm_surv_b,
                norm_sub_b,
                _norm_location(rec_b.village),
                _norm_location(rec_b.district),
            )
            hashes_b = hashes_by_record.get(rec_b.id, set())

            reasons: List[str] = []
            rule = ""
            confidence = 0.0

            if comp_a == comp_b and norm_surv_a:
                rule = "normalized_composite_location"
                confidence = 0.96
                reasons.append(
                    f"Normalized survey/subdivision '{rec_a.survey_number}' + village '{rec_a.village}' + district '{rec_a.district}' match."
                )
            elif norm_surv_a and norm_surv_a == norm_surv_b and _norm_location(rec_a.district) == _norm_location(rec_b.district):
                rule = "normalized_survey_district"
                confidence = 0.88
                reasons.append(
                    f"Normalized survey numbers '{rec_a.survey_number}' and '{rec_b.survey_number}' match in {rec_a.district}."
                )

            shared_hashes = hashes_a & hashes_b
            if shared_hashes:
                rule = rule or "shared_document_sha256"
                confidence = max(confidence, 0.92)
                reasons.append(f"Linked documents share identical SHA-256 hash ({next(iter(shared_hashes))[:12]}...).")

            if not reasons:
                continue

            cand = LandRecordDuplicateCandidate(
                source_record_id=rec_a.id,
                candidate_record_id=rec_b.id,
                match_rule=rule,
                match_reason=" ".join(reasons),
                confidence_score=confidence,
                review_status="pending_review",
            )
            db.add(cand)
            created.append(cand)

    db.commit()
    return list_record_duplicates(db, current_user)


def _assert_pair_access(
    db: Session, current_user: User, rec_a: LandRecord, rec_b: LandRecord
) -> None:
    if current_user.role == UserRole.CITIZEN.value:
        if rec_a.owner_id != current_user.id or rec_b.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to inspect or merge another user's land records.",
            )


def _serialize_candidate(
    db: Session, cand: LandRecordDuplicateCandidate
) -> Optional[Dict[str, Any]]:
    rec_a = db.get(LandRecord, cand.source_record_id)
    rec_b = db.get(LandRecord, cand.candidate_record_id)
    if rec_a is None or rec_b is None:
        return None
    return {
        "id": cand.id,
        "match_rule": cand.match_rule,
        "match_reason": cand.match_reason,
        "confidence_score": cand.confidence_score,
        "review_status": cand.review_status,
        "merged_into_record_id": cand.merged_into_record_id,
        "review_notes": cand.review_notes,
        "created_at": cand.created_at.isoformat(),
        "reviewed_at": cand.reviewed_at.isoformat() if cand.reviewed_at else None,
        "source_record": _to_land_record_read(db, rec_a).model_dump(mode="json"),
        "candidate_record": _to_land_record_read(db, rec_b).model_dump(mode="json"),
    }


def list_record_duplicates(db: Session, current_user: User) -> List[Dict[str, Any]]:
    accessible_ids = [r.id for r in _accessible_records_for_scan(db, current_user)]
    if current_user.role != UserRole.CITIZEN.value:
        # Also include already merged rows for admin/officer audit visibility
        all_real_ids = list(
            db.scalars(select(LandRecord.id).where(LandRecord.is_synthetic_demo.is_(False))).all()
        )
        accessible_ids = all_real_ids
    else:
        own_ids = list(
            db.scalars(select(LandRecord.id).where(LandRecord.owner_id == current_user.id)).all()
        )
        accessible_ids = own_ids

    if not accessible_ids:
        return []

    rows = list(
        db.scalars(
            select(LandRecordDuplicateCandidate)
            .where(
                and_(
                    LandRecordDuplicateCandidate.source_record_id.in_(accessible_ids),
                    LandRecordDuplicateCandidate.candidate_record_id.in_(accessible_ids),
                )
            )
            .order_by(LandRecordDuplicateCandidate.confidence_score.desc(), LandRecordDuplicateCandidate.id.desc())
        ).all()
    )
    items: List[Dict[str, Any]] = []
    for row in rows:
        serialized = _serialize_candidate(db, row)
        if serialized:
            items.append(serialized)
    return items


def review_record_duplicate_candidate(
    db: Session,
    *,
    current_user: User,
    candidate_id: int,
    action: str,
    primary_record_id: Optional[int] = None,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    cand = db.get(LandRecordDuplicateCandidate, candidate_id)
    if cand is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Duplicate candidate record pair not found.",
        )

    rec_a = db.get(LandRecord, cand.source_record_id)
    rec_b = db.get(LandRecord, cand.candidate_record_id)
    if rec_a is None or rec_b is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One of the linked land records no longer exists.",
        )
    _assert_pair_access(db, current_user, rec_a, rec_b)

    now = datetime.now(timezone.utc)

    if action in {"confirm_distinct", "dismiss"}:
        cand.review_status = "confirmed_distinct" if action == "confirm_distinct" else "dismissed"
        cand.reviewed_by_id = current_user.id
        cand.review_notes = (notes or "").strip() or None
        cand.reviewed_at = now
        db.add(cand)
        record_audit(
            db,
            actor=current_user,
            action=f"LAND_RECORD_DUPLICATE_{action.upper()}",
            target_type="land_record_duplicate",
            target_id=str(cand.id),
            details={"source_id": rec_a.id, "candidate_id": rec_b.id, "notes": cand.review_notes},
        )
        db.commit()
        db.refresh(cand)
        result = _serialize_candidate(db, cand)
        assert result is not None
        return result

    if action == "merge_into_primary":
        if primary_record_id not in {rec_a.id, rec_b.id}:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="primary_record_id must be one of the two records in this duplicate pair.",
            )
        if rec_a.owner_id != rec_b.owner_id and current_user.role == UserRole.CITIZEN.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot merge records belonging to different owners without administrative review.",
            )

        primary = rec_a if primary_record_id == rec_a.id else rec_b
        secondary = rec_b if primary.id == rec_a.id else rec_a

        if secondary.verification_status == "archived_merged":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Secondary record has already been merged and archived.",
            )

        # Re-link all child artifacts safely to primary record (never deleting historical data)
        db.execute(
            update(LandDocument)
            .where(LandDocument.land_record_id == secondary.id)
            .values(land_record_id=primary.id)
        )
        db.execute(
            update(VerificationRequest)
            .where(VerificationRequest.land_record_id == secondary.id)
            .values(land_record_id=primary.id)
        )
        db.execute(
            update(SpatialValidationIssue)
            .where(SpatialValidationIssue.land_record_id == secondary.id)
            .values(land_record_id=primary.id)
        )
        db.execute(
            update(SpatialRiskIndicator)
            .where(SpatialRiskIndicator.land_record_id == secondary.id)
            .values(land_record_id=primary.id)
        )
        db.execute(
            update(DocumentParcelMatch)
            .where(DocumentParcelMatch.land_record_id == secondary.id)
            .values(land_record_id=primary.id)
        )

        # Preserve provenance snapshot on primary record before archiving secondary
        existing_versions = list(
            db.scalars(
                select(LandRecordHistory.version_number).where(
                    LandRecordHistory.land_record_id == primary.id
                )
            ).all()
        )
        next_ver = max(existing_versions, default=0) + 1
        db.add(
            LandRecordHistory(
                land_record_id=primary.id,
                version_number=next_ver,
                effective_date=now,
                owner_name=primary.ownership_summary,
                survey_number=primary.survey_number,
                subdivision_number=primary.subdivision_number,
                extent_acres=primary.extent_acres,
                extent_hectares=primary.extent_hectares,
                land_type=primary.land_type,
                geometry=primary.geometry,
                document_reference=f"MERGED_FROM:{secondary.survey_number}",
                change_summary=(
                    f"Safe human-approved merge of duplicate record #{secondary.id} ({secondary.survey_number})."
                ),
                is_synthetic_demo=False,
            )
        )

        secondary.verification_status = "archived_merged"
        db.add(secondary)

        cand.review_status = "merged"
        cand.merged_into_record_id = primary.id
        cand.reviewed_by_id = current_user.id
        cand.review_notes = (notes or "").strip() or None
        cand.reviewed_at = now
        db.add(cand)

        db.add(
            Notification(
                user_id=primary.owner_id,
                title=f"Land Records Merged ({primary.survey_number})",
                message=(
                    f"Record #{secondary.id} ({secondary.survey_number}) was safely merged into "
                    f"#{primary.id} ({primary.survey_number}). Linked documents and verification history were preserved."
                ),
                category="verification",
            )
        )
        record_audit(
            db,
            actor=current_user,
            action="LAND_RECORD_MERGED",
            target_type="land_record",
            target_id=str(primary.id),
            details={
                "primary_record_id": primary.id,
                "archived_secondary_record_id": secondary.id,
                "secondary_survey_number": secondary.survey_number,
                "notes": cand.review_notes,
            },
        )
        db.commit()
        db.refresh(cand)
        result = _serialize_candidate(db, cand)
        assert result is not None
        return result

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail="Invalid review action. Allowed: confirm_distinct, dismiss, merge_into_primary.",
    )
