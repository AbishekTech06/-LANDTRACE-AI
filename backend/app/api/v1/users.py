from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.governance import AuditLog, Notification
from app.models.user import User, UserRole
from app.schemas.user import AdminRoleUpdate, UserProfileUpdate, UserRead
from app.services import auth_service

router = APIRouter()


@router.get("/me", response_model=UserRead, summary="Get authenticated user profile")
def get_my_profile(current_user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.model_validate(current_user)


@router.patch("/me", response_model=UserRead, summary="Update authenticated user profile")
def update_my_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserRead:
    return auth_service.update_user_profile(db=db, user=current_user, payload=payload)


@router.get(
    "/officer/jurisdiction",
    summary="Jurisdiction telemetry check (Revenue Officer or Administrator only)",
)
def get_officer_jurisdiction(
    current_user: User = Depends(require_roles(UserRole.REVENUE_OFFICER, UserRole.ADMINISTRATOR)),
) -> dict[str, str]:
    return {
        "officer_email": current_user.email,
        "role": current_user.role,
        "state": current_user.state,
        "district": current_user.district,
        "clearance": "authorized",
    }


@router.get(
    "/admin/pending-verifications",
    response_model=List[UserRead],
    summary="List accounts awaiting Revenue Officer / Administrator verification",
)
def list_pending_verifications(
    _admin: User = Depends(require_roles(UserRole.ADMINISTRATOR)),
    db: Session = Depends(get_db),
) -> List[UserRead]:
    return auth_service.list_pending_verifications(db=db)


@router.patch(
    "/admin/{user_id}/role",
    response_model=UserRead,
    summary="Verify and assign an authorized role (Administrator only)",
)
def assign_user_role(
    user_id: int,
    payload: AdminRoleUpdate,
    admin_user: User = Depends(require_roles(UserRole.ADMINISTRATOR)),
    db: Session = Depends(get_db),
) -> UserRead:
    updated = auth_service.update_user_role_by_admin(
        db=db,
        target_user_id=user_id,
        payload=payload,
    )
    db.add(
        Notification(
            user_id=updated.id,
            title="Account Authorization Updated",
            message=(
                f"Your LandTrace AI role is now {updated.role.replace('_', ' ').title()} "
                f"({updated.verification_status.replace('_', ' ')})."
            ),
            category="security",
        )
    )
    db.add(
        AuditLog(
            actor_id=admin_user.id,
            actor_email=admin_user.email,
            actor_role=admin_user.role,
            action="USER_ROLE_ASSIGNED",
            target_type="user",
            target_id=updated.email,
            details={"role": updated.role, "verification_status": updated.verification_status},
        )
    )
    db.commit()
    return updated
