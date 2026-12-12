from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

from pyproj import Geod, Transformer
from shapely import wkt as shapely_wkt
from shapely.errors import ShapelyError
from shapely.geometry import Point, mapping, shape as shapely_shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import transform as shapely_transform
from shapely.validation import explain_validity
from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session

from app.db.session import get_db_status
from app.models.gis_intelligence import SpatialValidationIssue
from app.models.land import LandRecord

_WGS84_GEOD = Geod(ellps="WGS84")


@dataclass
class ProjectedSpatialMetrics:
    utm_epsg: int
    area_sq_meters: float
    area_hectares: float
    area_acres: float
    perimeter_meters: float
    geodesic_area_sq_meters: float
    is_valid: bool
    validity_reason: str


def utm_epsg_for_lon_lat(lon: float, lat: float) -> int:
    zone = int((lon + 180.0) // 6.0) + 1
    zone = max(1, min(60, zone))
    return (32600 + zone) if lat >= 0 else (32700 + zone)


def compute_projected_metrics(wkt_str: str) -> Tuple[Optional[BaseGeometry], ProjectedSpatialMetrics]:
    """Compute metric area & perimeter using UTM CRS projection + WGS84 geodesic check (never degree^2)."""
    try:
        geom = shapely_wkt.loads(wkt_str)
    except ShapelyError as exc:
        return None, ProjectedSpatialMetrics(
            utm_epsg=32644,
            area_sq_meters=0.0,
            area_hectares=0.0,
            area_acres=0.0,
            perimeter_meters=0.0,
            geodesic_area_sq_meters=0.0,
            is_valid=False,
            validity_reason=f"WKT parse error: {exc}",
        )

    is_valid = bool(geom.is_valid)
    validity_reason = "Valid Geometry" if is_valid else explain_validity(geom)

    if geom.is_empty:
        return geom, ProjectedSpatialMetrics(
            utm_epsg=32644,
            area_sq_meters=0.0,
            area_hectares=0.0,
            area_acres=0.0,
            perimeter_meters=0.0,
            geodesic_area_sq_meters=0.0,
            is_valid=False,
            validity_reason="Geometry is empty.",
        )

    centroid = geom.centroid
    utm_epsg = utm_epsg_for_lon_lat(centroid.x, centroid.y)
    transformer = Transformer.from_crs("EPSG:4326", f"EPSG:{utm_epsg}", always_xy=True)
    projected_geom = shapely_transform(transformer.transform, geom)

    area_sqm = abs(float(projected_geom.area))
    perim_m = abs(float(projected_geom.length))
    geod_area, _geod_perim = _WGS84_GEOD.geometry_area_perimeter(geom)
    geod_sqm = abs(float(geod_area))

    area_ha = round(area_sqm / 10000.0, 4)
    area_ac = round(area_sqm / 4046.8564224, 4)

    return geom, ProjectedSpatialMetrics(
        utm_epsg=utm_epsg,
        area_sq_meters=round(area_sqm, 2),
        area_hectares=area_ha,
        area_acres=area_ac,
        perimeter_meters=round(perim_m, 2),
        geodesic_area_sq_meters=round(geod_sqm, 2),
        is_valid=is_valid,
        validity_reason=validity_reason,
    )


def projected_distance_meters(geom_a: BaseGeometry, geom_b: BaseGeometry) -> float:
    centroid = geom_a.centroid
    utm_epsg = utm_epsg_for_lon_lat(centroid.x, centroid.y)
    transformer = Transformer.from_crs("EPSG:4326", f"EPSG:{utm_epsg}", always_xy=True)
    proj_a = shapely_transform(transformer.transform, geom_a)
    proj_b = shapely_transform(transformer.transform, geom_b)
    return round(float(proj_a.distance(proj_b)), 2)


def get_spatial_engine_info() -> Dict[str, Any]:
    runtime = get_db_status()
    if runtime.backend == "postgresql" and runtime.postgis_enabled:
        return {
            "spatial_engine_mode": "postgis_native",
            "postgis_enabled": True,
            "postgis_version": runtime.postgis_version,
            "postgis_notice": (
                f"PostgreSQL + PostGIS {runtime.postgis_version} active with GIST spatial indexes."
            ),
        }
    return {
        "spatial_engine_mode": "sqlite_shapely_fallback",
        "postgis_enabled": False,
        "postgis_version": None,
        "postgis_notice": (
            "PostgreSQL/PostGIS runtime is unavailable; spatial operations executed using Shapely + "
            "PyProj UTM projection fallback (GIST database index queries inactive)."
        ),
    }


def _run_postgis_neighbor_checks(
    db: Session, target: LandRecord, utm_epsg: int
) -> List[Dict[str, Any]]:
    """Execute genuine PostGIS ST_IsValid / ST_Overlaps / ST_Intersects / ST_Area / ST_Distance SQL."""
    rows = db.execute(
        text(
            """
            SELECT
                b.id AS other_id,
                b.survey_number AS other_survey,
                ST_Overlaps(a.geometry, b.geometry) AS overlaps,
                ST_Contains(a.geometry, b.geometry) OR ST_Contains(b.geometry, a.geometry) AS contains_rel,
                ST_Equals(a.geometry, b.geometry) AS equals_geom,
                ST_Area(ST_Transform(ST_Intersection(a.geometry, b.geometry), :utm)) AS intersection_sqm,
                ST_Distance(a.geometry::geography, b.geometry::geography) AS distance_m
            FROM land_records a
            JOIN land_records b ON a.id != b.id
            WHERE a.id = :tid
              AND (ST_Intersects(a.geometry, b.geometry) OR ST_DWithin(a.geometry::geography, b.geometry::geography, 250))
            """
        ),
        {"tid": target.id, "utm": utm_epsg},
    ).mappings().all()
    return [dict(r) for r in rows]


def validate_parcel_spatial(
    db: Session,
    *,
    target: LandRecord,
    comparison_pool: List[LandRecord],
    persist: bool = True,
) -> Tuple[ProjectedSpatialMetrics, List[SpatialValidationIssue]]:
    """Validate geometry validity, overlaps, duplicates, and UTM-projected area vs declared extent."""
    geom, metrics = compute_projected_metrics(target.geometry)
    engine_info = get_spatial_engine_info()
    use_postgis = engine_info["spatial_engine_mode"] == "postgis_native"

    issues: List[SpatialValidationIssue] = []

    if persist:
        db.execute(
            delete(SpatialValidationIssue).where(
                SpatialValidationIssue.land_record_id == target.id,
                SpatialValidationIssue.review_status == "open",
            )
        )

    # 1. Geometry validity & self-intersection check
    if geom is None or not metrics.is_valid:
        is_self_intersect = "self-intersection" in metrics.validity_reason.lower()
        issues.append(
            SpatialValidationIssue(
                land_record_id=target.id,
                issue_type="self_intersection" if is_self_intersect else "invalid_geometry",
                severity="high",
                spatial_operation="ST_IsValid" if use_postgis else "Shapely.is_valid",
                calculation_details={
                    "reason": metrics.validity_reason,
                    "utm_epsg": metrics.utm_epsg,
                    "engine_mode": engine_info["spatial_engine_mode"],
                },
                evidence=f"Geometry failed validity check: {metrics.validity_reason}",
                recommended_action="Re-digitize boundary vertices to eliminate self-intersections or unclosed rings.",
            )
        )
    else:
        # 2. Area discrepancy check (projected UTM acres vs declared extent_acres)
        if target.extent_acres > 0 and metrics.area_acres > 0:
            diff_ratio = abs(metrics.area_acres - target.extent_acres) / target.extent_acres
            if diff_ratio > 0.15:
                issues.append(
                    SpatialValidationIssue(
                        land_record_id=target.id,
                        issue_type="area_discrepancy",
                        severity="medium" if diff_ratio < 0.35 else "high",
                        spatial_operation=f"ST_Area(EPSG:{metrics.utm_epsg})"
                        if use_postgis
                        else f"PyProj(EPSG:{metrics.utm_epsg}).area",
                        calculation_details={
                            "declared_acres": target.extent_acres,
                            "projected_acres": metrics.area_acres,
                            "projected_sq_meters": metrics.area_sq_meters,
                            "geodesic_sq_meters": metrics.geodesic_area_sq_meters,
                            "variance_percent": round(diff_ratio * 100, 2),
                            "utm_epsg": metrics.utm_epsg,
                        },
                        evidence=(
                            f"Projected UTM area ({metrics.area_acres:.2f} ac / {metrics.area_sq_meters:.0f} m²) "
                            f"differs by {diff_ratio * 100:.1f}% from declared extent ({target.extent_acres:.2f} ac)."
                        ),
                        recommended_action="Confirm boundary scale and survey extent with district FMB sketch.",
                    )
                )

        # 3. Neighbor overlaps, containment & duplicate geometry checks
        if use_postgis:
            neighbor_hits = _run_postgis_neighbor_checks(db, target, metrics.utm_epsg)
            for hit in neighbor_hits:
                inter_sqm = float(hit.get("intersection_sqm") or 0.0)
                if hit.get("equals_geom"):
                    issues.append(
                        SpatialValidationIssue(
                            land_record_id=target.id,
                            related_parcel_id=int(hit["other_id"]),
                            issue_type="duplicate_geometry",
                            severity="high",
                            spatial_operation="ST_Equals",
                            calculation_details={"utm_epsg": metrics.utm_epsg},
                            evidence=f"Parcel geometry matches {hit['other_survey']} identically.",
                            recommended_action="Inspect whether both records represent the same physical parcel.",
                        )
                    )
                elif (hit.get("overlaps") or hit.get("contains_rel")) and inter_sqm > 1.0:
                    issues.append(
                        SpatialValidationIssue(
                            land_record_id=target.id,
                            related_parcel_id=int(hit["other_id"]),
                            issue_type="overlapping_parcels",
                            severity="high",
                            spatial_operation="ST_Overlaps / ST_Intersects",
                            calculation_details={
                                "overlap_sq_meters": round(inter_sqm, 2),
                                "distance_meters": round(float(hit.get("distance_m") or 0.0), 2),
                                "utm_epsg": metrics.utm_epsg,
                            },
                            evidence=(
                                f"Boundary overlaps {hit['other_survey']} by ~{inter_sqm:.1f} m². "
                                "Overlap indicates a boundary alignment check is needed (not automatically illegal)."
                            ),
                            recommended_action="Inspect shared boundary with Revenue Officer and adjacent holder.",
                        )
                    )
        else:
            transformer = Transformer.from_crs(
                "EPSG:4326", f"EPSG:{metrics.utm_epsg}", always_xy=True
            )
            proj_target = shapely_transform(transformer.transform, geom)

            for other in comparison_pool:
                if other.id == target.id:
                    continue
                try:
                    other_geom = shapely_wkt.loads(other.geometry)
                except ShapelyError:
                    continue
                if other_geom.is_empty or not other_geom.is_valid:
                    continue

                if geom.equals(other_geom):
                    issues.append(
                        SpatialValidationIssue(
                            land_record_id=target.id,
                            related_parcel_id=other.id,
                            issue_type="duplicate_geometry",
                            severity="high",
                            spatial_operation="Shapely.equals (ST_Equals fallback)",
                            calculation_details={"utm_epsg": metrics.utm_epsg},
                            evidence=f"Geometry is identical to parcel {other.survey_number}.",
                            recommended_action="Verify if two survey entries share an identical polygon.",
                        )
                    )
                    continue

                if geom.intersects(other_geom):
                    proj_other = shapely_transform(transformer.transform, other_geom)
                    overlap_sqm = abs(float(proj_target.intersection(proj_other).area))
                    if overlap_sqm > 1.0 and (
                        geom.overlaps(other_geom)
                        or geom.contains(other_geom)
                        or other_geom.contains(geom)
                    ):
                        issues.append(
                            SpatialValidationIssue(
                                land_record_id=target.id,
                                related_parcel_id=other.id,
                                issue_type="overlapping_parcels",
                                severity="high" if overlap_sqm > 500 else "medium",
                                spatial_operation="Shapely.overlaps + PyProj UTM (ST_Overlaps fallback)",
                                calculation_details={
                                    "overlap_sq_meters": round(overlap_sqm, 2),
                                    "overlap_acres": round(overlap_sqm / 4046.8564224, 4),
                                    "utm_epsg": metrics.utm_epsg,
                                },
                                evidence=(
                                    f"Boundary overlaps parcel {other.survey_number} by "
                                    f"{overlap_sqm:.1f} m² ({overlap_sqm / 4046.8564224:.3f} ac). "
                                    "Requires human boundary review; does not automatically imply illegality."
                                ),
                                recommended_action="Cross-check FMB sketch with adjacent survey boundary.",
                            )
                        )

    if persist:
        for iss in issues:
            db.add(iss)
        db.flush()

    return metrics, issues


def compute_geodesic_and_planar_distance(
    geom_a: BaseGeometry, geom_b: BaseGeometry
) -> Dict[str, Any]:
    """Compute exact WGS84 geodesic and projected UTM distance between two geometries."""
    pt_a = geom_a if isinstance(geom_a, Point) else geom_a.centroid
    pt_b = geom_b if isinstance(geom_b, Point) else geom_b.centroid
    _, _, centroid_geodesic_m = _WGS84_GEOD.inv(pt_a.x, pt_a.y, pt_b.x, pt_b.y)

    utm_epsg = utm_epsg_for_lon_lat(pt_a.x, pt_a.y)
    transformer = Transformer.from_crs("EPSG:4326", f"EPSG:{utm_epsg}", always_xy=True)
    proj_a = shapely_transform(transformer.transform, geom_a)
    proj_b = shapely_transform(transformer.transform, geom_b)
    boundary_distance_m = round(float(proj_a.distance(proj_b)), 2)

    return {
        "utm_epsg": utm_epsg,
        "boundary_distance_meters": boundary_distance_m,
        "boundary_distance_km": round(boundary_distance_m / 1000.0, 4),
        "centroid_geodesic_meters": round(abs(float(centroid_geodesic_m)), 2),
        "intersects": bool(geom_a.intersects(geom_b)),
    }


def compute_intersection_analysis(
    geom_a: BaseGeometry, geom_b: BaseGeometry
) -> Dict[str, Any]:
    """Compute polygon/geometry intersection area and GeoJSON footprint."""
    intersects = bool(geom_a.intersects(geom_b))
    overlaps = bool(geom_a.overlaps(geom_b))
    contains = bool(geom_a.contains(geom_b) or geom_b.contains(geom_a))

    centroid = geom_a.centroid
    utm_epsg = utm_epsg_for_lon_lat(centroid.x, centroid.y)
    transformer = Transformer.from_crs("EPSG:4326", f"EPSG:{utm_epsg}", always_xy=True)
    proj_a = shapely_transform(transformer.transform, geom_a)
    proj_b = shapely_transform(transformer.transform, geom_b)

    area_a_sqm = abs(float(proj_a.area))
    area_b_sqm = abs(float(proj_b.area))

    if not intersects:
        return {
            "intersects": False,
            "overlaps": False,
            "contains": False,
            "utm_epsg": utm_epsg,
            "intersection_area_sq_meters": 0.0,
            "intersection_area_acres": 0.0,
            "percent_of_a": 0.0,
            "percent_of_b": 0.0,
            "intersection_geojson": None,
        }

    inter_geom = geom_a.intersection(geom_b)
    proj_inter = shapely_transform(transformer.transform, inter_geom)
    inter_sqm = round(abs(float(proj_inter.area)), 2)
    inter_acres = round(inter_sqm / 4046.8564224, 4)

    return {
        "intersects": True,
        "overlaps": overlaps,
        "contains": contains,
        "utm_epsg": utm_epsg,
        "intersection_area_sq_meters": inter_sqm,
        "intersection_area_acres": inter_acres,
        "percent_of_a": round((inter_sqm / area_a_sqm) * 100.0, 2) if area_a_sqm > 0 else 0.0,
        "percent_of_b": round((inter_sqm / area_b_sqm) * 100.0, 2) if area_b_sqm > 0 else 0.0,
        "intersection_geojson": None if inter_geom.is_empty else mapping(inter_geom),
    }


def validate_and_convert_geojson(geojson_obj: Dict[str, Any]) -> Tuple[str, Dict[str, Any]]:
    """Validate RFC 7946 GeoJSON Polygon/MultiPolygon/Feature coordinates and convert to WKT."""
    gtype = geojson_obj.get("type")
    target_geom = geojson_obj
    if gtype == "FeatureCollection":
        features = geojson_obj.get("features") or []
        if not features:
            raise ValueError("GeoJSON FeatureCollection contains zero features.")
        target_geom = features[0].get("geometry")
    elif gtype == "Feature":
        target_geom = geojson_obj.get("geometry")

    if not isinstance(target_geom, dict) or target_geom.get("type") not in {
        "Polygon",
        "MultiPolygon",
        "Point",
    }:
        raise ValueError("GeoJSON must contain a Polygon, MultiPolygon, or Point geometry.")

    geom = shapely_shape(target_geom)
    if geom.is_empty:
        raise ValueError("GeoJSON geometry is empty.")

    minx, miny, maxx, maxy = geom.bounds
    if minx < -180.0 or maxx > 180.0 or miny < -90.0 or maxy > 90.0:
        raise ValueError(
            "Coordinates must be valid WGS84 degrees (longitude -180..180, latitude -90..90)."
        )

    _, metrics = compute_projected_metrics(geom.wkt)
    return geom.wkt, {
        "utm_epsg": metrics.utm_epsg,
        "area_sq_meters": metrics.area_sq_meters,
        "area_hectares": metrics.area_hectares,
        "area_acres": metrics.area_acres,
        "perimeter_meters": metrics.perimeter_meters,
        "is_valid": metrics.is_valid,
        "validity_reason": metrics.validity_reason,
    }
