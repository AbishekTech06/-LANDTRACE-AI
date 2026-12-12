from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from shapely import wkt as shapely_wkt
from shapely.errors import ShapelyError
from shapely.geometry import Point
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db, get_db_status
from app.models.gis_intelligence import DocumentParcelMatch, SpatialRiskIndicator
from app.models.land import LandDocument, LandRecord
from app.models.user import User, UserRole
from app.schemas.dashboards import (
    DocumentMatchRequest,
    GisParcelFeature,
    LandAnalyticsResponse,
    SpatialReviewSubmitRequest,
    SpatialValidationRequest,
)
from app.services.document_parcel_matching_service import match_document_to_parcels
from app.services.gis_intelligence_service import (
    assert_parcel_access,
    build_phase05_analytics,
    get_accessible_parcels_stmt,
    get_parcel_detail_and_spatial_analysis,
    serialize_gis_parcel,
    submit_spatial_issue_for_review,
)
from app.services.historical_analysis_service import build_historical_comparison
from app.services.dashboard_service import record_audit
from app.services.spatial_validation_service import (
    compute_geodesic_and_planar_distance,
    compute_intersection_analysis,
    compute_projected_metrics,
    get_spatial_engine_info,
    validate_and_convert_geojson,
    validate_parcel_spatial,
)

router = APIRouter()


class DistanceCalculationRequest(BaseModel):
    parcel_id_a: Optional[int] = None
    parcel_id_b: Optional[int] = None
    lat1: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    lng1: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    lat2: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    lng2: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    geometry_wkt_a: Optional[str] = Field(default=None, max_length=20000)
    geometry_wkt_b: Optional[str] = Field(default=None, max_length=20000)


class PointInPolygonRequest(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)
    geometry_wkt: Optional[str] = Field(default=None, max_length=20000)
    include_demo: bool = False


class IntersectionRequest(BaseModel):
    parcel_id_a: Optional[int] = None
    parcel_id_b: Optional[int] = None
    geometry_wkt_a: Optional[str] = Field(default=None, max_length=20000)
    geometry_wkt_b: Optional[str] = Field(default=None, max_length=20000)


class GeoJsonImportRequest(BaseModel):
    geojson: Dict[str, Any]
    land_record_id: Optional[int] = None
    declared_acres: Optional[float] = Field(default=None, gt=0)


@router.get(
    "/parcels",
    response_model=List[GisParcelFeature],
    summary="List GIS parcel footprints scoped by role and synthetic demo flag",
)
def get_gis_parcels(
    state: Optional[str] = Query(default=None, max_length=80),
    district: Optional[str] = Query(default=None, max_length=80),
    village: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[str] = Query(default=None, alias="status", max_length=32),
    q: Optional[str] = Query(default=None, max_length=120),
    include_demo: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[GisParcelFeature]:
    stmt = get_accessible_parcels_stmt(
        current_user,
        state=state,
        district=district,
        village=village,
        status_filter=status_filter,
        q=q,
        include_demo=include_demo,
    )
    rows = db.scalars(stmt.order_by(LandRecord.id.asc())).all()
    return [GisParcelFeature(**serialize_gis_parcel(db, r)) for r in rows]


@router.get("/parcels/geojson", summary="RFC 7946 GeoJSON FeatureCollection of accessible parcels")
def get_gis_geojson(
    state: Optional[str] = Query(default=None, max_length=80),
    district: Optional[str] = Query(default=None, max_length=80),
    include_demo: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    stmt = get_accessible_parcels_stmt(
        current_user, state=state, district=district, include_demo=include_demo
    )
    rows = db.scalars(stmt.order_by(LandRecord.id.asc())).all()
    features = []
    for r in rows:
        serialized = serialize_gis_parcel(db, r)
        features.append(
            {
                "type": "Feature",
                "id": serialized["id"],
                "geometry": serialized["geometry_geojson"],
                "properties": {
                    "survey_number": serialized["survey_number"],
                    "title": serialized["title"],
                    "state": serialized["state"],
                    "district": serialized["district"],
                    "village": serialized["village"],
                    "extent_acres": serialized["extent_acres"],
                    "verification_status": serialized["verification_status"],
                    "risk_level": serialized["risk_level"],
                    "is_synthetic_demo": serialized["is_synthetic_demo"],
                    "boundary_notice": serialized["boundary_notice"],
                },
            }
        )
    return {
        "type": "FeatureCollection",
        "spatial_engine": get_spatial_engine_info(),
        "features": features,
    }


@router.get("/parcels/{parcel_id}", summary="Get GIS parcel details and linked document summaries")
def get_parcel_detail(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return get_parcel_detail_and_spatial_analysis(db, current_user, parcel_id)


@router.get(
    "/parcels/{parcel_id}/spatial-analysis",
    summary="Run projected UTM & PostGIS/Shapely spatial analysis on a parcel",
)
def get_parcel_spatial_analysis(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return get_parcel_detail_and_spatial_analysis(db, current_user, parcel_id)


@router.post(
    "/spatial-validation",
    summary="Validate parcel geometry, overlaps, duplicates, and projected metric area",
)
def run_spatial_validation(
    payload: SpatialValidationRequest = SpatialValidationRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    engine_info = get_spatial_engine_info()

    if payload.geometry_wkt:
        geom, metrics = compute_projected_metrics(payload.geometry_wkt)
        issues: List[Dict[str, Any]] = []
        if geom is None or not metrics.is_valid:
            issues.append(
                {
                    "issue_type": "self_intersection"
                    if "self-intersection" in metrics.validity_reason.lower()
                    else "invalid_geometry",
                    "severity": "high",
                    "evidence": metrics.validity_reason,
                }
            )
        elif payload.declared_acres and metrics.area_acres > 0:
            diff_ratio = abs(metrics.area_acres - payload.declared_acres) / payload.declared_acres
            if diff_ratio > 0.15:
                issues.append(
                    {
                        "issue_type": "area_discrepancy",
                        "severity": "medium",
                        "evidence": (
                            f"Projected UTM area ({metrics.area_acres:.2f} ac) differs by "
                            f"{diff_ratio * 100:.1f}% from declared ({payload.declared_acres:.2f} ac)."
                        ),
                    }
                )
        return {
            "spatial_engine": engine_info,
            "projected_metrics": {
                "utm_epsg": metrics.utm_epsg,
                "area_sq_meters": metrics.area_sq_meters,
                "area_hectares": metrics.area_hectares,
                "area_acres": metrics.area_acres,
                "perimeter_meters": metrics.perimeter_meters,
                "is_valid": metrics.is_valid,
                "validity_reason": metrics.validity_reason,
            },
            "issues": issues,
        }

    pool = list(db.scalars(get_accessible_parcels_stmt(current_user, include_demo=True)).all())
    if payload.parcel_id is not None:
        target = assert_parcel_access(db, current_user, payload.parcel_id)
        targets = [target]
    else:
        targets = pool

    results = []
    total_issues = 0
    for t in targets:
        metrics, issues = validate_parcel_spatial(db, target=t, comparison_pool=pool, persist=True)
        total_issues += len(issues)
        results.append(
            {
                "parcel_id": t.id,
                "survey_number": t.survey_number,
                "utm_epsg": metrics.utm_epsg,
                "area_sq_meters": metrics.area_sq_meters,
                "area_acres": metrics.area_acres,
                "is_valid": metrics.is_valid,
                "issue_count": len(issues),
                "issues": [
                    {
                        "id": i.id,
                        "issue_type": i.issue_type,
                        "severity": i.severity,
                        "spatial_operation": i.spatial_operation,
                        "evidence": i.evidence,
                        "calculation_details": i.calculation_details,
                        "recommended_action": i.recommended_action,
                    }
                    for i in issues
                ],
            }
        )
    db.commit()
    return {
        "spatial_engine": engine_info,
        "validated_parcel_count": len(targets),
        "total_issues_detected": total_issues,
        "results": results,
    }


@router.post(
    "/document-matching",
    summary="Match Phase 04 extracted document entities against accessible GIS parcels",
)
def run_document_matching(
    payload: DocumentMatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    doc = db.get(LandDocument, payload.document_id)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    if current_user.role == UserRole.CITIZEN.value and doc.uploaded_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to match another citizen's document.",
        )

    candidates = list(db.scalars(get_accessible_parcels_stmt(current_user, include_demo=True)).all())
    return match_document_to_parcels(db, document=doc, candidate_parcels=candidates, persist=True)


@router.get("/risk-indicators", summary="List explainable spatial risk indicators scoped by role")
def list_spatial_risk_indicators(
    parcel_id: Optional[int] = Query(default=None),
    severity: Optional[str] = Query(default=None, max_length=24),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    accessible_ids = [
        r.id for r in db.scalars(get_accessible_parcels_stmt(current_user, include_demo=True)).all()
    ]
    if not accessible_ids:
        return {"items": [], "total": 0, "page": page, "page_size": page_size}

    stmt = select(SpatialRiskIndicator).where(
        SpatialRiskIndicator.land_record_id.in_(accessible_ids)
    )
    if parcel_id is not None:
        assert_parcel_access(db, current_user, parcel_id)
        stmt = stmt.where(SpatialRiskIndicator.land_record_id == parcel_id)
    if severity:
        stmt = stmt.where(SpatialRiskIndicator.severity == severity)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(SpatialRiskIndicator.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return {
        "disclaimer": (
            "AI spatial risk indicators assist human review and never establish legal ownership or fraud."
        ),
        "items": [
            {
                "id": r.id,
                "land_record_id": r.land_record_id,
                "risk_category": r.risk_category,
                "severity": r.severity,
                "explanation": r.explanation,
                "spatial_evidence": r.spatial_evidence,
                "related_document_id": r.related_document_id,
                "review_recommendation": r.review_recommendation,
                "verification_status": r.verification_status,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post(
    "/risk-indicators/{parcel_id}/submit-review",
    summary="Submit detected spatial inconsistencies for authorized human review",
)
def submit_spatial_for_review(
    parcel_id: int,
    payload: SpatialReviewSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    parcel = assert_parcel_access(db, current_user, parcel_id)
    return submit_spatial_issue_for_review(
        db, current_user=current_user, parcel=parcel, comments=payload.comments
    )


@router.get(
    "/historical-comparison/{parcel_id}",
    summary="Compare dated historical land record snapshots for a parcel",
)
def get_historical_comparison(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    parcel = assert_parcel_access(db, current_user, parcel_id)
    return build_historical_comparison(db, parcel)


@router.get(
    "/parcels/{parcel_id}/verification-summary",
    summary="Generate explainable spatial verification summary for a parcel",
)
def get_spatial_verification_summary(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    analysis = get_parcel_detail_and_spatial_analysis(db, current_user, parcel_id)
    history = build_historical_comparison(db, assert_parcel_access(db, current_user, parcel_id))
    match_stmt = select(DocumentParcelMatch).where(
        DocumentParcelMatch.land_record_id == parcel_id
    )
    if current_user.role == UserRole.CITIZEN.value:
        match_stmt = match_stmt.join(
            LandDocument, LandDocument.id == DocumentParcelMatch.document_id
        ).where(LandDocument.uploaded_by_id == current_user.id)
    matches = list(db.scalars(match_stmt).all())
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "parcel": analysis["parcel"],
        "spatial_engine": analysis["spatial_engine"],
        "projected_metrics": analysis["projected_metrics"],
        "validation_issues": analysis["validation_issues"],
        "document_matching": [
            {
                "document_id": m.document_id,
                "match_confidence": m.match_confidence,
                "match_status": m.match_status,
                "is_ambiguous": m.is_ambiguous,
                "matched_fields": m.matched_fields,
                "conflicting_fields": m.conflicting_fields,
                "missing_fields": m.missing_fields,
            }
            for m in matches
        ],
        "historical_comparison": history,
        "risk_analysis": analysis["risk_analysis"],
    }


@router.get(
    "/analytics",
    response_model=LandAnalyticsResponse,
    summary="Land intelligence analytics aggregated from active database records",
)
def get_land_analytics(
    district: Optional[str] = Query(default=None, max_length=80),
    village: Optional[str] = Query(default=None, max_length=120),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LandAnalyticsResponse:
    data = build_phase05_analytics(
        db,
        current_user,
        district=district,
        village=village,
        date_from=date_from,
        date_to=date_to,
    )
    return LandAnalyticsResponse(**data)


def _resolve_geometry(
    db: Session,
    current_user: User,
    parcel_id: Optional[int],
    wkt_str: Optional[str],
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    if parcel_id is not None:
        parcel = assert_parcel_access(db, current_user, parcel_id)
        return shapely_wkt.loads(parcel.geometry), parcel.survey_number
    if wkt_str:
        try:
            geom = shapely_wkt.loads(wkt_str.strip())
            return geom, "Ad-hoc WKT Geometry"
        except ShapelyError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid WKT geometry: {exc}",
            ) from exc
    if lat is not None and lng is not None:
        return Point(lng, lat), f"Point({lat:.5f}, {lng:.5f})"
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail="Provide valid parcel ID, WKT geometry, or latitude/longitude coordinates.",
    )


@router.post("/tools/distance", summary="Compute geodesic and UTM projected distance")
def calculate_spatial_distance(
    payload: DistanceCalculationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    geom_a, label_a = _resolve_geometry(
        db, current_user, payload.parcel_id_a, payload.geometry_wkt_a, payload.lat1, payload.lng1
    )
    geom_b, label_b = _resolve_geometry(
        db, current_user, payload.parcel_id_b, payload.geometry_wkt_b, payload.lat2, payload.lng2
    )
    result = compute_geodesic_and_planar_distance(geom_a, geom_b)
    return {
        "spatial_engine": get_spatial_engine_info(),
        "source_label": label_a,
        "target_label": label_b,
        **result,
    }


@router.post("/tools/point-in-polygon", summary="Check whether a coordinate falls inside parcel boundaries")
def check_point_in_polygon(
    payload: PointInPolygonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    pt = Point(payload.lng, payload.lat)
    matches: List[Dict[str, Any]] = []

    if payload.geometry_wkt:
        try:
            poly = shapely_wkt.loads(payload.geometry_wkt.strip())
        except ShapelyError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid polygon WKT: {exc}",
            ) from exc
        inside = bool(poly.covers(pt))
        return {
            "spatial_engine": get_spatial_engine_info(),
            "point": {"lat": payload.lat, "lng": payload.lng},
            "inside_target_polygon": inside,
            "matched_parcels": [],
        }

    engine_info = get_spatial_engine_info()
    runtime = get_db_status()
    if runtime.backend == "postgresql" and runtime.postgis_enabled:
        base_stmt = get_accessible_parcels_stmt(current_user, include_demo=payload.include_demo)
        filtered = base_stmt.where(
            text(
                "ST_Covers(land_records.geometry, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326))"
            ).bindparams(lng=payload.lng, lat=payload.lat)
        )
        matched_rows = list(db.scalars(filtered).all())
        matches = [
            {
                "parcel_id": rec.id,
                "survey_number": rec.survey_number,
                "title": rec.title,
                "district": rec.district,
                "village": rec.village,
                "verification_status": rec.verification_status,
            }
            for rec in matched_rows
        ]
    else:
        pool = list(
            db.scalars(
                get_accessible_parcels_stmt(current_user, include_demo=payload.include_demo)
            ).all()
        )
        for rec in pool:
            try:
                geom = shapely_wkt.loads(rec.geometry)
            except ShapelyError:
                continue
            if geom.covers(pt):
                matches.append(
                    {
                        "parcel_id": rec.id,
                        "survey_number": rec.survey_number,
                        "title": rec.title,
                        "district": rec.district,
                        "village": rec.village,
                        "verification_status": rec.verification_status,
                    }
                )
    return {
        "spatial_engine": engine_info,
        "point": {"lat": payload.lat, "lng": payload.lng},
        "inside_target_polygon": len(matches) > 0,
        "matched_parcels": matches,
    }


@router.post("/tools/intersection", summary="Compute polygon intersection geometry and area")
def check_polygon_intersection(
    payload: IntersectionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    geom_a, label_a = _resolve_geometry(
        db, current_user, payload.parcel_id_a, payload.geometry_wkt_a
    )
    geom_b, label_b = _resolve_geometry(
        db, current_user, payload.parcel_id_b, payload.geometry_wkt_b
    )
    if not geom_a.is_valid or not geom_b.is_valid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Both geometries must be topologically valid before computing intersection.",
        )
    analysis = compute_intersection_analysis(geom_a, geom_b)
    return {
        "spatial_engine": get_spatial_engine_info(),
        "geometry_a_label": label_a,
        "geometry_b_label": label_b,
        **analysis,
    }


@router.post("/import/geojson", summary="Validate GeoJSON geometry and optionally attach it to a parcel")
def import_and_validate_geojson(
    payload: GeoJsonImportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    try:
        wkt_str, metrics = validate_and_convert_geojson(payload.geojson)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    updated_record_id: Optional[int] = None
    if payload.land_record_id is not None:
        parcel = assert_parcel_access(db, current_user, payload.land_record_id)
        if not metrics["is_valid"]:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Cannot attach invalid geometry: {metrics['validity_reason']}",
            )
        parcel.geometry = wkt_str
        parcel.official_boundary_source = "user_geojson_import"
        db.add(parcel)
        record_audit(
            db,
            actor=current_user,
            action="GEOJSON_BOUNDARY_IMPORTED",
            target_type="land_record",
            target_id=parcel.survey_number,
            details={"area_acres": metrics["area_acres"], "utm_epsg": metrics["utm_epsg"]},
        )
        db.commit()
        updated_record_id = parcel.id

    variance_percent = None
    if payload.declared_acres and metrics["area_acres"] > 0:
        variance_percent = round(
            abs(metrics["area_acres"] - payload.declared_acres) / payload.declared_acres * 100.0, 2
        )

    return {
        "spatial_engine": get_spatial_engine_info(),
        "wkt": wkt_str,
        "projected_metrics": metrics,
        "variance_vs_declared_percent": variance_percent,
        "attached_to_record_id": updated_record_id,
    }
