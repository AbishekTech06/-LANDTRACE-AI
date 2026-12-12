from sqlalchemy import func, select
from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.db.base import Base
from app.db.seed_phase03 import seed_phase03_demo_data
from app.db.seed_phase05 import seed_phase05_demo_data
from app.db.session import get_engine, get_session_factory
from app.models.parcel import Parcel


SEED_PARCELS = [
    {
        "parcel_code": "LT-PAR-0001",
        "title": "Cascade Watershed Buffer Zone A",
        "region": "Pacific Northwest Sector 04",
        "area_hectares": 142.85,
        "ndvi_score": 0.78,
        "status": "monitored",
        "geometry": "POLYGON((-122.42 45.52, -122.40 45.52, -122.40 45.54, -122.42 45.54, -122.42 45.52))",
    },
    {
        "parcel_code": "LT-PAR-0002",
        "title": "Redwood Canopy Corridor North",
        "region": "Coastal Ridge Sector 02",
        "area_hectares": 89.40,
        "ndvi_score": 0.84,
        "status": "verified",
        "geometry": "POLYGON((-124.08 41.21, -124.06 41.21, -124.06 41.23, -124.08 41.23, -124.08 41.21))",
    },
]


def init_db(seed_defaults: bool = True) -> None:
    """Create schema tables and optionally seed baseline Phase 01 telemetry parcels."""
    engine = get_engine()
    Base.metadata.create_all(bind=engine)

    if not seed_defaults:
        return

    session_factory = get_session_factory()
    db: Session = session_factory()
    try:
        existing_count = db.scalar(select(func.count(Parcel.id))) or 0
        if existing_count == 0:
            for item in SEED_PARCELS:
                db.add(Parcel(**item))
            db.commit()
        seed_phase03_demo_data(db)
        seed_phase05_demo_data(db)
    finally:
        db.close()
