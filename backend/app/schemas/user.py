import re
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.user import UserRole, VerificationStatus

MOBILE_REGEX = re.compile(r"^\+?[0-9]{10,15}$")


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    mobile_number: str
    state: str
    district: str
    role: UserRole
    requested_role: UserRole
    verification_status: VerificationStatus
    is_active: bool
    last_login_at: Optional[datetime] = None
    created_at: datetime


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    mobile_number: Optional[str] = Field(default=None, min_length=10, max_length=20)
    state: Optional[str] = Field(default=None, min_length=2, max_length=80)
    district: Optional[str] = Field(default=None, min_length=2, max_length=80)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = re.sub(r"[\s\-()]", "", value.strip())
        if not MOBILE_REGEX.match(cleaned):
            raise ValueError("Mobile number must contain 10 to 15 digits (optional leading +).")
        return cleaned


class AdminRoleUpdate(BaseModel):
    role: UserRole
    verification_status: VerificationStatus = VerificationStatus.VERIFIED
