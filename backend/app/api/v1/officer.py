from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.dashboards import (
    OfficerDashboardStats,
    OfficerDecisionInput,
    PaginatedResponse,
    VerificationRequestRead,
    VerificationWorkspaceDetail,
)
from app.services import dashboard_service

router = APIRouter()

_officer_dep = require_roles(UserRole.REVENUE_OFFICER, UserRole.ADMINISTRATOR)


@router.get(
    "/dashboard",
    response_model=OfficerDashboardStats,
    summary="Revenue Officer Command Center statistics",
)
def get_officer_dashboard(
    current_user: User = Depends(_officer_dep),
    db: Session = Depends(get_db),
) -> OfficerDashboardStats:
    return dashboard_service.get_officer_dashboard(db=db, current_user=current_user)


@router.get(
    "/verifications",
    response_model=PaginatedResponse[VerificationRequestRead],
    summary="Verification priority queue for assigned and unassigned cases",
)
def list_verification_queue(
    status_filter: Optional[str] = Query(default=None, alias="status", max_length=32),
    priority: Optional[str] = Query(default=None, max_length=24),
    district: Optional[str] = Query(default=None, max_length=80),
    q: Optional[str] = Query(default=None, max_length=120),
    assigned_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(_officer_dep),
    db: Session = Depends(get_db),
) -> PaginatedResponse[VerificationRequestRead]:
    return dashboard_service.list_officer_verifications(
        db=db,
        current_user=current_user,
        status_filter=status_filter,
        priority=priority,
        district=district,
        q=q,
        assigned_only=assigned_only,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/verifications/{request_id}",
    response_model=VerificationWorkspaceDetail,
    summary="Open dedicated officer verification workspace for a case",
)
def get_verification_workspace(
    request_id: int,
    current_user: User = Depends(_officer_dep),
    db: Session = Depends(get_db),
) -> VerificationWorkspaceDetail:
    return dashboard_service.get_officer_workspace_detail(
        db=db, current_user=current_user, request_id=request_id
    )


@router.post(
    "/verifications/{request_id}/claim",
    response_model=VerificationRequestRead,
    summary="Claim an unassigned verification request",
)
def claim_verification(
    request_id: int,
    current_user: User = Depends(_officer_dep),
    db: Session = Depends(get_db),
) -> VerificationRequestRead:
    return dashboard_service.claim_verification_case(
        db=db, current_user=current_user, request_id=request_id
    )


@router.post(
    "/verifications/{request_id}/decision",
    response_model=VerificationRequestRead,
    summary="Approve, reject, or request corrections with audit logging",
)
def decide_verification(
    request_id: int,
    payload: OfficerDecisionInput,
    current_user: User = Depends(_officer_dep),
    db: Session = Depends(get_db),
) -> VerificationRequestRead:
    return dashboard_service.decide_verification_case(
        db=db, current_user=current_user, request_id=request_id, payload=payload
    )
