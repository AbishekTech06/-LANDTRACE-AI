from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.dashboards import (
    AdminDashboardStats,
    AdminUserAuthorizationInput,
    AuditLogRead,
    PaginatedResponse,
)
from app.schemas.user import UserRead
from app.services import dashboard_service

router = APIRouter()

_admin_dep = require_roles(UserRole.ADMINISTRATOR)


@router.get(
    "/dashboard",
    response_model=AdminDashboardStats,
    summary="Administrator Control Center statistics",
)
def get_admin_dashboard(
    _admin: User = Depends(_admin_dep),
    db: Session = Depends(get_db),
) -> AdminDashboardStats:
    return dashboard_service.get_admin_dashboard(db=db)


@router.get(
    "/users",
    response_model=PaginatedResponse[UserRead],
    summary="Paginated platform user directory",
)
def list_users(
    q: Optional[str] = Query(default=None, max_length=120),
    role: Optional[str] = Query(default=None, max_length=32),
    verification_status: Optional[str] = Query(default=None, max_length=32),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=50),
    _admin: User = Depends(_admin_dep),
    db: Session = Depends(get_db),
) -> PaginatedResponse[UserRead]:
    return dashboard_service.list_admin_users(
        db=db,
        q=q,
        role=role,
        verification_status=verification_status,
        page=page,
        page_size=page_size,
    )


@router.patch(
    "/users/{user_id}/authorization",
    response_model=UserRead,
    summary="Authorize officer/admin role or toggle user status",
)
def update_user_authorization(
    user_id: int,
    payload: AdminUserAuthorizationInput,
    admin_user: User = Depends(_admin_dep),
    db: Session = Depends(get_db),
) -> UserRead:
    return dashboard_service.authorize_user_by_admin(
        db=db,
        admin_user=admin_user,
        target_user_id=user_id,
        payload=payload,
    )


@router.get(
    "/audit-logs",
    response_model=PaginatedResponse[AuditLogRead],
    summary="System-wide immutable governance audit logs",
)
def list_audit_logs(
    action: Optional[str] = Query(default=None, max_length=80),
    actor_role: Optional[str] = Query(default=None, max_length=32),
    q: Optional[str] = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=50),
    _admin: User = Depends(_admin_dep),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AuditLogRead]:
    return dashboard_service.list_audit_logs(
        db=db,
        action=action,
        actor_role=actor_role,
        q=q,
        page=page,
        page_size=page_size,
    )
