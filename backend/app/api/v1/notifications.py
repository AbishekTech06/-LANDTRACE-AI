from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.dashboards import NotificationRead, PaginatedResponse
from app.services import dashboard_service

router = APIRouter()


@router.get(
    "",
    response_model=PaginatedResponse[NotificationRead],
    summary="List authenticated user's notifications",
)
def list_notifications(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[NotificationRead]:
    return dashboard_service.list_user_notifications(
        db=db, current_user=current_user, page=page, page_size=page_size
    )


@router.patch(
    "/{notification_id}/read",
    response_model=NotificationRead,
    summary="Mark a single notification as read",
)
def read_notification(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationRead:
    return dashboard_service.mark_notification_read(
        db=db, current_user=current_user, notification_id=notification_id
    )


@router.post("/read-all", summary="Mark all user notifications as read")
def read_all_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    updated = dashboard_service.mark_all_notifications_read(db=db, current_user=current_user)
    return {"updated_count": updated}
