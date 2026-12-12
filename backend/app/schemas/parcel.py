from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator
from shapely import wkt as shapely_wkt
from shapely.errors import ShapelyError


class ParcelCreate(BaseModel):
    parcel_code: str = Field(..., min_length=3, max_length=64)
    title: str = Field(..., min_length=2, max_length=200)
    region: str = Field(..., min_length=2, max_length=120)
    area_hectares: float = Field(..., gt=0)
    ndvi_score: float = Field(default=0.5, ge=-1.0, le=1.0)
    status: str = Field(default="monitored", max_length=32)
    geometry: str = Field(..., min_length=7, description="WKT geometry in EPSG:4326")

    @field_validator("geometry")
    @classmethod
    def validate_wkt(cls, value: str) -> str:
        try:
            geom = shapely_wkt.loads(value.strip())
        except ShapelyError as exc:
            raise ValueError(f"Invalid WKT geometry: {exc}") from exc
        if geom.is_empty:
            raise ValueError("Geometry cannot be empty")
        return geom.wkt


class ParcelRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    parcel_code: str
    title: str
    region: str
    area_hectares: float
    ndvi_score: float
    status: str
    geometry: str
    centroid_lat: Optional[float] = None
    centroid_lng: Optional[float] = None
    created_at: datetime
