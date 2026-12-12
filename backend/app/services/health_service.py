from datetime import datetime, timezone

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.session import get_db_status
from app.models.parcel import Parcel
from app.schemas.health import ArchitectureStatus, DatabaseStatus, HealthResponse


def build_health_response(db: Session, settings: Settings) -> HealthResponse:
    """Verify active database connectivity and assemble Phase 01 readiness status."""
    db.execute(text("SELECT 1"))
    parcel_count = db.scalar(select(func.count(Parcel.id))) or 0
    runtime = get_db_status()

    return HealthResponse(
        status="healthy",
        service=settings.app_name,
        version=settings.app_version,
        timestamp=datetime.now(timezone.utc),
        database=DatabaseStatus(
            backend=runtime.backend,
            url_redacted=runtime.url_redacted,
            postgis_enabled=runtime.postgis_enabled,
            postgis_version=runtime.postgis_version,
            fallback_active=runtime.fallback_active,
            fallback_reason=runtime.fallback_reason,
            default_srid=settings.default_srid,
        ),
        architecture=ArchitectureStatus(
            api_version="v1",
            environment=settings.app_env,
            parcel_count=parcel_count,
        ),
    )
