from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from shapely import wkt as shapely_wkt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.parcel import Parcel
from app.models.user import User
from app.schemas.parcel import ParcelCreate, ParcelRead

router = APIRouter()


def _to_parcel_read(parcel: Parcel) -> ParcelRead:
    geom = shapely_wkt.loads(parcel.geometry)
    centroid = geom.centroid
    return ParcelRead(
        id=parcel.id,
        parcel_code=parcel.parcel_code,
        title=parcel.title,
        region=parcel.region,
        area_hectares=parcel.area_hectares,
        ndvi_score=parcel.ndvi_score,
        status=parcel.status,
        geometry=parcel.geometry,
        centroid_lat=round(centroid.y, 6),
        centroid_lng=round(centroid.x, 6),
        created_at=parcel.created_at,
    )


@router.get("", response_model=List[ParcelRead], summary="List baseline parcels")
def list_parcels(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ParcelRead]:
    rows = db.scalars(select(Parcel).order_by(Parcel.id.asc())).all()
    return [_to_parcel_read(row) for row in rows]


@router.post(
    "",
    response_model=ParcelRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a geospatial parcel",
)
def create_parcel(
    payload: ParcelCreate,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ParcelRead:
    existing = db.scalar(select(Parcel).where(Parcel.parcel_code == payload.parcel_code))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Parcel code '{payload.parcel_code}' already exists.",
        )

    parcel = Parcel(**payload.model_dump())
    db.add(parcel)
    db.commit()
    db.refresh(parcel)
    return _to_parcel_read(parcel)
