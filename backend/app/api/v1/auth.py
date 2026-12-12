from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit_guard
from app.db.session import get_db
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    RegisterResponse,
    ResetPasswordRequest,
    TokenResponse,
)
from app.services import auth_service

router = APIRouter()


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new LandTrace AI account",
    dependencies=[Depends(rate_limit_guard("auth", 30))],
)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> RegisterResponse:
    return auth_service.register_user(db=db, payload=payload)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate and issue JWT access & refresh tokens",
    dependencies=[Depends(rate_limit_guard("auth", 30))],
)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    return auth_service.authenticate_user(db=db, payload=payload, settings=settings)


@router.post(
    "/refresh",
    response_model=TokenResponse,
    summary="Rotate refresh token and issue a fresh token pair",
    dependencies=[Depends(rate_limit_guard("auth", 60))],
)
def refresh(
    payload: RefreshRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    return auth_service.rotate_refresh_token(db=db, payload=payload, settings=settings)


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Revoke active refresh token",
)
def logout(
    payload: LogoutRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    auth_service.revoke_refresh_token(db=db, payload=payload)
    return MessageResponse(message="Session terminated successfully.")


@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    summary="Request a secure time-limited password reset token",
    dependencies=[Depends(rate_limit_guard("auth", 20))],
)
def forgot_password(
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ForgotPasswordResponse:
    return auth_service.request_password_reset(db=db, payload=payload, settings=settings)


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password using a valid reset token",
    dependencies=[Depends(rate_limit_guard("auth", 20))],
)
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    auth_service.reset_password(db=db, payload=payload)
    return MessageResponse(message="Password updated successfully. You may now sign in.")
