from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.land import LandRecord
from app.models.user import User, UserRole
from app.schemas.dashboards import LandRecordRead, PaginatedResponse
from app.services.dashboard_service import (
    _to_land_record_read,
    get_citizen_record_detail,
    record_audit,
)
from app.services.record_duplicate_service import (
    list_record_duplicates,
    review_record_duplicate_candidate,
    scan_record_duplicates,
)

router = APIRouter()


class LandRecordUpdateInput(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    subdivision_number: Optional[str] = Field(default=None, max_length=32)
    taluk: Optional[str] = Field(default=None, min_length=2, max_length=80)
    village: Optional[str] = Field(default=None, min_length=2, max_length=120)
    ownership_summary: Optional[str] = Field(default=None, min_length=2, max_length=240)
    geometry: Optional[str] = Field(default=None, max_length=20000)


class DuplicateCandidateReviewInput(BaseModel):
    action: Literal["confirm_distinct", "dismiss", "merge_into_primary"]
    primary_record_id: Optional[int] = None
    notes: Optional[str] = Field(default=None, max_length=500)


@router.get(
    "",
    response_model=PaginatedResponse[LandRecordRead],
    summary="Search and list accessible land records with survey, subdivision, village, and district filters",
)
def list_land_records(
    q: Optional[str] = Query(default=None, max_length=120),
    district: Optional[str] = Query(default=None, max_length=80),
    village: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[str] = Query(default=None, alias="status", max_length=32),
    include_archived: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[LandRecordRead]:
    stmt = select(LandRecord).where(LandRecord.is_synthetic_demo.is_(False))
    if current_user.role == UserRole.CITIZEN.value:
        stmt = stmt.where(LandRecord.owner_id == current_user.id)
    if not include_archived:
        stmt = stmt.where(LandRecord.verification_status != "archived_merged")
    if district:
        stmt = stmt.where(LandRecord.district == district)
    if village:
        stmt = stmt.where(LandRecord.village.ilike(f"%{village.strip()}%"))
    if status_filter:
        stmt = stmt.where(LandRecord.verification_status == status_filter)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                LandRecord.survey_number.ilike(like),
                LandRecord.subdivision_number.ilike(like),
                LandRecord.title.ilike(like),
                LandRecord.village.ilike(like),
                LandRecord.district.ilike(like),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(LandRecord.updated_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[LandRecordRead](
        items=[_to_land_record_read(db, row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/duplicates", summary="List flagged duplicate land record candidates")
def get_record_duplicates(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return list_record_duplicates(db, current_user)


@router.post("/duplicates/scan", summary="Scan accessible land records for potential duplicates")
def trigger_record_duplicate_scan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return scan_record_duplicates(db, current_user)


@router.post(
    "/duplicates/{candidate_id}/review",
    summary="Confirm distinct, dismiss, or safely merge a reviewed duplicate land record pair",
)
def review_duplicate_candidate(
    candidate_id: int,
    payload: DuplicateCandidateReviewInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return review_record_duplicate_candidate(
        db,
        current_user=current_user,
        candidate_id=candidate_id,
        action=payload.action,
        primary_record_id=payload.primary_record_id,
        notes=payload.notes,
    )


@router.get("/{record_id}", summary="Get authorized land record detail and linked documents")
def get_record_detail(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, object]:
    record, docs = get_citizen_record_detail(db=db, current_user=current_user, record_id=record_id)
    return {"record": record, "documents": docs}


@router.patch(
    "/{record_id}",
    response_model=LandRecordRead,
    summary="Update metadata or boundary on an authorized land record",
)
def update_record_detail(
    record_id: int,
    payload: LandRecordUpdateInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LandRecordRead:
    record = db.get(LandRecord, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Land record not found.")
    if (
        current_user.role == UserRole.CITIZEN.value
        and record.owner_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to modify another user's land record.",
        )

    updates = payload.model_dump(exclude_unset=True)
    for key, val in updates.items():
        if val is not None:
            setattr(record, key, val.strip() if isinstance(val, str) else val)

    db.add(record)
    record_audit(
        db,
        actor=current_user,
        action="LAND_RECORD_UPDATED",
        target_type="land_record",
        target_id=str(record.id),
        details={"updated_fields": list(updates.keys())},
    )
    db.commit()
    db.refresh(record)
    return _to_land_record_read(db, record)
