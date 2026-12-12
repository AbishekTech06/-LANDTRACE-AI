from typing import Any, Optional

from geoalchemy2 import Geometry
from geoalchemy2.elements import WKBElement, WKTElement
from geoalchemy2.shape import to_shape
from shapely import wkt as shapely_wkt
from sqlalchemy import Text
from sqlalchemy.engine import Dialect
from sqlalchemy.types import TypeDecorator


class GeoGeometry(TypeDecorator):
    """Portable spatial geometry type: PostGIS Geometry on PostgreSQL, WKT Text on SQLite."""

    impl = Text
    cache_ok = True
    spatial_index = False

    def __init__(self, geometry_type: str = "GEOMETRY", srid: int = 4326) -> None:
        super().__init__()
        self.geometry_type = geometry_type
        self.srid = srid

    def load_dialect_impl(self, dialect: Optional[Dialect]) -> Any:
        if dialect is None:
            return Text()
        if dialect.name == "postgresql":
            return dialect.type_descriptor(
                Geometry(geometry_type=self.geometry_type, srid=self.srid)
            )
        return dialect.type_descriptor(Text())

    def process_bind_param(
        self, value: Optional[str], dialect: Optional[Dialect]
    ) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        # Validate WKT geometry syntax using Shapely when storing
        geom = shapely_wkt.loads(cleaned)
        normalized_wkt = geom.wkt
        if dialect is not None and dialect.name == "postgresql":
            return f"SRID={self.srid};{normalized_wkt}"
        return normalized_wkt

    def process_result_value(self, value: Any, dialect: Dialect) -> Optional[str]:
        if value is None:
            return None
        if isinstance(value, (WKBElement, WKTElement)):
            return to_shape(value).wkt
        return str(value)
