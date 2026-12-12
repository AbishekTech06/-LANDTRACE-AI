from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class DatabaseStatus(BaseModel):
    backend: str
    url_redacted: str
    postgis_enabled: bool
    postgis_version: Optional[str] = None
    fallback_active: bool
    fallback_reason: Optional[str] = None
    default_srid: int = 4326


class ArchitectureStatus(BaseModel):
    api_version: str
    environment: str
    parcel_count: int


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    timestamp: datetime
    database: DatabaseStatus
    architecture: ArchitectureStatus
