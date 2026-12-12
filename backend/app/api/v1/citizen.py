from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.dashboards import (
    CitizenDashboardStats,
    LandDocumentCreate,
    LandDocumentRead,
    LandRecordCreate,
    LandRecordRead,
    PaginatedResponse,
    VerificationRequestRead,
)
from app.services import dashboard_service

router = APIRouter()


@router.get("/dashboard", response_model=CitizenDashboardStats, summary="Citizen dashboard statistics")
def get_citizen_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CitizenDashboardStats:
    return dashboard_service.get_citizen_dashboard(db=db, current_user=current_user)


@router.get(
    "/records",
    response_model=PaginatedResponse[LandRecordRead],
    summary="List authorized citizen land records",
)
def list_my_records(
    q: Optional[str] = Query(default=None, max_length=120),
    district: Optional[str] = Query(default=None, max_length=80),
    status_filter: Optional[str] = Query(default=None, alias="status", max_length=32),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[LandRecordRead]:
    return dashboard_service.list_citizen_records(
        db=db,
        current_user=current_user,
        q=q,
        district=district,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/records",
    response_model=LandRecordRead,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a personal land record for verification",
)
def submit_my_record(
    payload: LandRecordCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LandRecordRead:
    return dashboard_service.create_citizen_land_record(
        db=db, current_user=current_user, payload=payload
    )


@router.get(
    "/records/{record_id}",
    summary="Get citizen land record detail and attached documents",
)
def get_my_record_detail(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    record, docs = dashboard_service.get_citizen_record_detail(
        db=db, current_user=current_user, record_id=record_id
    )
    return {"record": record, "documents": docs}


@router.post(
    "/records/{record_id}/documents",
    response_model=LandDocumentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Attach supporting land document metadata to an owned parcel",
)
def upload_record_document(
    record_id: int,
    payload: LandDocumentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LandDocumentRead:
    return dashboard_service.attach_citizen_document(
        db=db, current_user=current_user, record_id=record_id, payload=payload
    )


@router.get(
    "/applications",
    response_model=PaginatedResponse[VerificationRequestRead],
    summary="Track citizen verification applications",
)
def list_my_applications(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[VerificationRequestRead]:
    return dashboard_service.list_citizen_applications(
        db=db, current_user=current_user, page=page, page_size=page_size
    )
