import logging
from datetime import timedelta
from typing import List, Optional

import jwt
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_jwt_token,
    ensure_utc,
    generate_opaque_token,
    hash_password,
    hash_token,
    utc_now,
    verify_password,
)
from app.models.auth_token import PasswordResetToken, RefreshToken
from app.models.governance import AuditLog
from app.models.user import User, UserRole, VerificationStatus
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    RegisterResponse,
    ResetPasswordRequest,
    TokenResponse,
)
from app.schemas.user import AdminRoleUpdate, UserProfileUpdate, UserRead

logger = logging.getLogger("landtrace.auth")


def _issue_token_pair(
    *,
    db: Session,
    user: User,
    remember_me: bool,
    settings: Settings,
) -> TokenResponse:
    access_token, expires_in = create_access_token(
        user_id=user.id,
        email=user.email,
        role=user.role,
        settings=settings,
    )
    refresh_token, jti, refresh_exp = create_refresh_token(
        user_id=user.id,
        remember_me=remember_me,
        settings=settings,
    )
    db.add(
        RefreshToken(
            user_id=user.id,
            jti=jti,
            token_hash=hash_token(refresh_token),
            expires_at=refresh_exp,
        )
    )
    db.commit()
    db.refresh(user)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=expires_in,
        user=UserRead.model_validate(user),
    )


def register_user(db: Session, payload: RegisterRequest) -> RegisterResponse:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address is already registered.",
        )

    # Enforce strict role governance: self-registration never grants privileged authority
    requested = payload.account_type
    if requested in (UserRole.REVENUE_OFFICER, UserRole.ADMINISTRATOR):
        effective_role = UserRole.CITIZEN.value
        verification_status = VerificationStatus.PENDING_VERIFICATION.value
        message = (
            f"Account created with Citizen access. Your {requested.value.replace('_', ' ').title()} "
            "request is pending administrative verification."
        )
    else:
        effective_role = UserRole.CITIZEN.value
        verification_status = VerificationStatus.VERIFIED.value
        message = "Citizen account registered successfully."

    now = utc_now()
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        mobile_number=payload.mobile_number,
        password_hash=hash_password(payload.password),
        state=payload.state,
        district=payload.district,
        role=effective_role,
        requested_role=requested.value,
        verification_status=verification_status,
        terms_accepted=payload.terms_accepted,
        terms_accepted_at=now,
    )
    db.add(user)
    db.flush()
    db.add(
        AuditLog(
            actor_id=user.id,
            actor_email=user.email,
            actor_role=user.role,
            action="USER_REGISTERED",
            target_type="user",
            target_id=user.email,
            details={"requested_role": requested.value, "verification_status": verification_status},
        )
    )
    db.commit()
    db.refresh(user)

    return RegisterResponse(
        message=message,
        user=UserRead.model_validate(user),
    )


def authenticate_user(db: Session, payload: LoginRequest, settings: Settings) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        db.add(
            AuditLog(
                actor_id=user.id if user else None,
                actor_email=payload.email,
                actor_role=user.role if user else "anonymous",
                action="USER_LOGIN_FAILED",
                target_type="user",
                target_id=payload.email,
                details={"reason": "invalid_credentials"},
            )
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact an Administrator.",
        )

    user.last_login_at = utc_now()
    db.add(user)
    db.add(
        AuditLog(
            actor_id=user.id,
            actor_email=user.email,
            actor_role=user.role,
            action="USER_LOGIN_SUCCESS",
            target_type="user",
            target_id=user.email,
            details={"remember_me": payload.remember_me},
        )
    )
    db.commit()
    db.refresh(user)

    return _issue_token_pair(
        db=db,
        user=user,
        remember_me=payload.remember_me,
        settings=settings,
    )


def rotate_refresh_token(db: Session, payload: RefreshRequest, settings: Settings) -> TokenResponse:
    try:
        decoded = decode_jwt_token(payload.refresh_token, settings=settings, expected_type="refresh")
        user_id = int(decoded["sub"])
        jti = str(decoded["jti"])
        remember_me = bool(decoded.get("remember_me", False))
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token_digest = hash_token(payload.refresh_token)
    stored = db.scalar(
        select(RefreshToken).where(
            RefreshToken.jti == jti,
            RefreshToken.token_hash == token_digest,
        )
    )
    if stored is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token not recognized.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    now = utc_now()
    if stored.revoked_at is not None:
        # Refresh token reuse detected: revoke all active sessions for safety
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == stored.user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has already been rotated or revoked. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if ensure_utc(stored.expires_at) <= now:
        stored.revoked_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Associated user account is unavailable.",
        )

    access_token, expires_in = create_access_token(
        user_id=user.id,
        email=user.email,
        role=user.role,
        settings=settings,
    )
    new_refresh_token, new_jti, new_exp = create_refresh_token(
        user_id=user.id,
        remember_me=remember_me,
        settings=settings,
    )

    stored.revoked_at = now
    stored.replaced_by_jti = new_jti
    db.add(
        RefreshToken(
            user_id=user.id,
            jti=new_jti,
            token_hash=hash_token(new_refresh_token),
            expires_at=new_exp,
        )
    )
    db.commit()
    db.refresh(user)

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        expires_in=expires_in,
        user=UserRead.model_validate(user),
    )


def revoke_refresh_token(db: Session, payload: LogoutRequest) -> None:
    token_digest = hash_token(payload.refresh_token)
    stored = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_digest))
    if stored is not None and stored.revoked_at is None:
        stored.revoked_at = utc_now()
        db.commit()


def request_password_reset(
    db: Session,
    payload: ForgotPasswordRequest,
    settings: Settings,
) -> ForgotPasswordResponse:
    user = db.scalar(select(User).where(User.email == payload.email))
    dev_token: Optional[str] = None
    is_dev = settings.app_env.lower() in {"development", "local", "test"}

    if user is not None and user.is_active:
        now = utc_now()
        # Invalidate prior unused reset tokens for this user
        db.execute(
            update(PasswordResetToken)
            .where(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.used_at.is_(None),
            )
            .values(used_at=now)
        )
        raw_token = generate_opaque_token(32)
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(raw_token),
                expires_at=now + timedelta(minutes=settings.password_reset_token_expire_minutes),
            )
        )
        db.commit()
        logger.info("Password reset token generated for user_id=%s", user.id)
        if is_dev:
            dev_token = raw_token

    return ForgotPasswordResponse(
        message=(
            "If an account matches that email address, a secure password reset token "
            "has been issued and remains valid for 30 minutes."
        ),
        delivery_mode="development_preview" if is_dev else "email_dispatch",
        dev_reset_token=dev_token,
    )


def reset_password(db: Session, payload: ResetPasswordRequest) -> None:
    token_digest = hash_token(payload.token.strip())
    record = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_digest)
    )
    now = utc_now()
    if record is None or record.used_at is not None or ensure_utc(record.expires_at) <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid, expired, or has already been used.",
        )

    user = db.get(User, record.user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Associated user account is unavailable.",
        )

    user.password_hash = hash_password(payload.new_password)
    record.used_at = now

    # Revoke all active refresh tokens upon password change
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    db.add(
        AuditLog(
            actor_id=user.id,
            actor_email=user.email,
            actor_role=user.role,
            action="USER_PASSWORD_RESET",
            target_type="user",
            target_id=user.email,
            details={"sessions_revoked": True},
        )
    )
    db.commit()


def update_user_profile(db: Session, user: User, payload: UserProfileUpdate) -> UserRead:
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if value is not None:
            setattr(user, field, value.strip() if isinstance(value, str) else value)
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserRead.model_validate(user)


def list_pending_verifications(db: Session) -> List[UserRead]:
    rows = db.scalars(
        select(User)
        .where(User.verification_status == VerificationStatus.PENDING_VERIFICATION.value)
        .order_by(User.created_at.asc())
    ).all()
    return [UserRead.model_validate(row) for row in rows]


def update_user_role_by_admin(
    db: Session,
    target_user_id: int,
    payload: AdminRoleUpdate,
) -> UserRead:
    target = db.get(User, target_user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    target.role = payload.role.value
    target.verification_status = payload.verification_status.value
    db.add(target)
    db.commit()
    db.refresh(target)
    return UserRead.model_validate(target)
