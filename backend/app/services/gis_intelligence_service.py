from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status
from shapely import wkt as shapely_wkt
from shapely.geometry import Polygon, mapping
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.gis_intelligence import (
    DocumentParcelMatch,
    LandRecordHistory,
    SpatialRiskIndicator,
    SpatialValidationIssue,
)
from app.models.governance import AuditLog, Notification, VerificationRequest
from app.models.land import LandDocument, LandRecord
from app.models.user import User, UserRole
from app.services.dashboard_service import record_audit
from app.services.historical_analysis_service import build_historical_comparison
from app.services.spatial_risk_service import synthesize_spatial_risks
from app.services.spatial_validation_service import (
    get_spatial_engine_info,
    validate_parcel_spatial,
)


def get_accessible_parcels_stmt(
    current_user: User,
    *,
    state: Optional[str] = None,
    district: Optional[str] = None,
    village: Optional[str] = None,
    status_filter: Optional[str] = None,
    q: Optional[str] = None,
    include_demo: bool = True,
):
    stmt = select(LandRecord)
    if current_user.role == UserRole.CITIZEN.value:
        if include_demo:
            stmt = stmt.where(
                or_(
                    LandRecord.owner_id == current_user.id,
                    LandRecord.is_synthetic_demo.is_(True),
                )
            )
        else:
            stmt = stmt.where(LandRecord.owner_id == current_user.id)
    elif not include_demo:
        stmt = stmt.where(LandRecord.is_synthetic_demo.is_(False))

    if state:
        stmt = stmt.where(LandRecord.state == state)
    if district:
        stmt = stmt.where(LandRecord.district == district)
    if village:
        stmt = stmt.where(LandRecord.village.ilike(f"%{village.strip()}%"))
    if status_filter:
        stmt = stmt.where(LandRecord.verification_status == status_filter)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                LandRecord.survey_number.ilike(like),
                LandRecord.title.ilike(like),
                LandRecord.village.ilike(like),
            )
        )
    return stmt


def assert_parcel_access(db: Session, current_user: User, parcel_id: int) -> LandRecord:
    parcel = db.get(LandRecord, parcel_id)
    if parcel is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Land parcel not found."
        )
    if (
        current_user.role == UserRole.CITIZEN.value
        and not parcel.is_synthetic_demo
        and parcel.owner_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another citizen's private parcel.",
        )
    return parcel


def serialize_gis_parcel(db: Session, rec: LandRecord) -> Dict[str, Any]:
    geom = shapely_wkt.loads(rec.geometry)
    centroid = geom.centroid
    if isinstance(geom, Polygon):
        latlngs = [[round(pt[1], 6), round(pt[0], 6)] for pt in geom.exterior.coords]
    else:
        latlngs = [[round(centroid.y, 6), round(centroid.x, 6)]]

    doc_count = (
        db.scalar(select(func.count(LandDocument.id)).where(LandDocument.land_record_id == rec.id))
        or 0
    )
    issue_count = (
        db.scalar(
            select(func.count(SpatialValidationIssue.id)).where(
                SpatialValidationIssue.land_record_id == rec.id,
                SpatialValidationIssue.review_status == "open",
            )
        )
        or 0
    )
    history_count = (
        db.scalar(
            select(func.count(LandRecordHistory.id)).where(
                LandRecordHistory.land_record_id == rec.id
            )
        )
        or 0
    )

    notice = (
        "SYNTHETIC DEMONSTRATION PARCEL — NOT AN OFFICIAL CADASTRAL BOUNDARY"
        if rec.is_synthetic_demo
        else "USER-SUBMITTED SURVEY POLYGON (UNOFFICIAL UNTIL CERTIFIED)"
    )

    return {
        "id": rec.id,
        "survey_number": rec.survey_number,
        "subdivision_number": rec.subdivision_number,
        "title": rec.title,
        "state": rec.state,
        "district": rec.district,
        "taluk": rec.taluk,
        "village": rec.village,
        "extent_acres": rec.extent_acres,
        "extent_hectares": rec.extent_hectares,
        "land_type": rec.land_type,
        "verification_status": rec.verification_status,
        "risk_score": rec.risk_score,
        "risk_level": rec.risk_level,
        "is_synthetic_demo": rec.is_synthetic_demo,
        "official_boundary_source": rec.official_boundary_source,
        "boundary_notice": notice,
        "centroid_lat": round(centroid.y, 6),
        "centroid_lng": round(centroid.x, 6),
        "polygon_latlngs": latlngs,
        "geometry_geojson": mapping(geom),
        "linked_document_count": doc_count,
        "spatial_issue_count": issue_count,
        "has_history": history_count >= 2,
    }


def get_parcel_detail_and_spatial_analysis(
    db: Session, current_user: User, parcel_id: int, *, persist: bool = False
) -> Dict[str, Any]:
    parcel = assert_parcel_access(db, current_user, parcel_id)
    pool = list(db.scalars(get_accessible_parcels_stmt(current_user, include_demo=True)).all())

    metrics, issues = validate_parcel_spatial(
        db, target=parcel, comparison_pool=pool, persist=persist
    )
    history = build_historical_comparison(db, parcel)
    risk_bundle = synthesize_spatial_risks(
        db,
        parcel=parcel,
        validation_issues=issues,
        historical_report=history,
        persist=persist,
    )
    if persist:
        db.commit()

    # Only expose linked documents the current user is permitted to inspect
    doc_stmt = select(LandDocument).where(LandDocument.land_record_id == parcel.id)
    if current_user.role == UserRole.CITIZEN.value:
        doc_stmt = doc_stmt.where(LandDocument.uploaded_by_id == current_user.id)
    docs = list(db.scalars(doc_stmt.order_by(LandDocument.uploaded_at.desc())).all())

    return {
        "parcel": serialize_gis_parcel(db, parcel),
        "spatial_engine": get_spatial_engine_info(),
        "projected_metrics": {
            "utm_epsg": metrics.utm_epsg,
            "area_sq_meters": metrics.area_sq_meters,
            "area_hectares": metrics.area_hectares,
            "area_acres": metrics.area_acres,
            "perimeter_meters": metrics.perimeter_meters,
            "geodesic_area_sq_meters": metrics.geodesic_area_sq_meters,
            "is_valid": metrics.is_valid,
            "validity_reason": metrics.validity_reason,
        },
        "validation_issues": [
            {
                "id": i.id,
                "issue_type": i.issue_type,
                "severity": i.severity,
                "spatial_operation": i.spatial_operation,
                "calculation_details": i.calculation_details,
                "evidence": i.evidence,
                "recommended_action": i.recommended_action,
                "review_status": i.review_status,
            }
            for i in issues
        ],
        "risk_analysis": risk_bundle,
        "historical_summary": {
            "history_available": history["history_available"],
            "snapshot_count": history["snapshot_count"],
            "difference_count": len(history["differences"]),
        },
        "linked_documents": [
            {
                "id": d.id,
                "file_name": d.original_filename or d.file_name,
                "document_type": d.predicted_document_type or d.document_type,
                "processing_status": d.processing_status,
                "review_status": d.review_status,
                "ocr_confidence": d.ocr_confidence,
            }
            for d in docs
        ],
    }


def submit_spatial_issue_for_review(
    db: Session,
    *,
    current_user: User,
    parcel: LandRecord,
    comments: str,
) -> Dict[str, Any]:
    issues = list(
        db.scalars(
            select(SpatialValidationIssue).where(
                SpatialValidationIssue.land_record_id == parcel.id,
                SpatialValidationIssue.review_status == "open",
            )
        ).all()
    )
    for iss in issues:
        iss.review_status = "submitted_for_review"
        iss.reviewer_comments = comments.strip()
        db.add(iss)

    db.add(
        Notification(
            user_id=current_user.id,
            title=f"Spatial Review Submitted ({parcel.survey_number})",
            message=f"Submitted {len(issues)} spatial finding(s) for officer review: {comments.strip()}",
            category="verification",
        )
    )
    record_audit(
        db,
        actor=current_user,
        action="SPATIAL_ISSUES_SUBMITTED_FOR_REVIEW",
        target_type="land_record",
        target_id=parcel.survey_number,
        details={"issue_count": len(issues), "comments": comments.strip()},
    )
    db.commit()
    return {
        "parcel_id": parcel.id,
        "survey_number": parcel.survey_number,
        "submitted_issue_count": len(issues),
        "status": "submitted_for_review",
    }


def build_phase05_analytics(
    db: Session,
    current_user: User,
    *,
    district: Optional[str] = None,
    village: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> Dict[str, Any]:
    stmt = get_accessible_parcels_stmt(
        current_user, district=district, village=village, include_demo=True
    )
    if date_from:
        stmt = stmt.where(LandRecord.created_at >= date_from)
    if date_to:
        stmt = stmt.where(LandRecord.created_at <= date_to)

    records = list(db.scalars(stmt).all())
    record_ids = [r.id for r in records]

    docs = (
        list(
            db.scalars(
                select(LandDocument).where(LandDocument.land_record_id.in_(record_ids))
            ).all()
        )
        if record_ids
        else []
    )
    vrs = (
        list(
            db.scalars(
                select(VerificationRequest).where(
                    VerificationRequest.land_record_id.in_(record_ids)
                )
            ).all()
        )
        if record_ids
        else []
    )
    issues = (
        list(
            db.scalars(
                select(SpatialValidationIssue).where(
                    SpatialValidationIssue.land_record_id.in_(record_ids)
                )
            ).all()
        )
        if record_ids
        else []
    )
    matches = (
        list(
            db.scalars(
                select(DocumentParcelMatch).where(
                    DocumentParcelMatch.land_record_id.in_(record_ids)
                )
            ).all()
        )
        if record_ids
        else []
    )
    histories = (
        list(
            db.scalars(
                select(LandRecordHistory).where(
                    LandRecordHistory.land_record_id.in_(record_ids)
                )
            ).all()
        )
        if record_ids
        else []
    )
    audit_stmt = select(AuditLog)
    if current_user.role == UserRole.CITIZEN.value:
        audit_stmt = audit_stmt.where(AuditLog.actor_id == current_user.id)
    audits = list(db.scalars(audit_stmt).all())

    # District stats
    dist_buckets: Dict[tuple[str, str], Dict[str, int]] = defaultdict(
        lambda: {"total": 0, "verified": 0, "pending": 0, "flagged": 0}
    )
    for rec in records:
        k = (rec.state, rec.district)
        dist_buckets[k]["total"] += 1
        if rec.verification_status == "verified":
            dist_buckets[k]["verified"] += 1
        elif rec.verification_status in {"flagged", "rejected", "correction_requested"}:
            dist_buckets[k]["flagged"] += 1
        else:
            dist_buckets[k]["pending"] += 1

    district_records = [
        {
            "state": s,
            "district": d,
            "total_records": c["total"],
            "verified_count": c["verified"],
            "pending_count": c["pending"],
            "flagged_count": c["flagged"],
        }
        for (s, d), c in sorted(dist_buckets.items(), key=lambda x: -x[1]["total"])
    ]

    status_counts: Dict[str, int] = defaultdict(int)
    for r in records:
        status_counts[r.verification_status] += 1

    doc_type_counts: Dict[str, Dict[str, int]] = defaultdict(lambda: {"total": 0, "matched": 0})
    for d in docs:
        doc_type_counts[d.document_type]["total"] += 1
        if d.comparison_status == "matched":
            doc_type_counts[d.document_type]["matched"] += 1

    priority_counts: Dict[str, int] = defaultdict(int)
    for vr in vrs:
        if vr.status in {"pending", "in_review", "correction_requested"}:
            priority_counts[vr.priority] += 1

    risk_counts: Dict[str, int] = defaultdict(int)
    for r in records:
        risk_counts[r.risk_level] += 1

    month_counts: Dict[str, int] = defaultdict(int)
    for a in audits:
        month_counts[a.created_at.strftime("%Y-%m")] += 1

    parcels_with_docs = len({d.land_record_id for d in docs if d.land_record_id})
    matched_parcel_ids = {m.land_record_id for m in matches if m.match_status == "matched"}
    overlap_alerts = sum(1 for i in issues if i.issue_type == "overlapping_parcels")
    hist_counts: Dict[int, int] = defaultdict(int)
    for h in histories:
        hist_counts[h.land_record_id] += 1
    hist_available = sum(1 for cnt in hist_counts.values() if cnt >= 2)

    demo_count = sum(1 for r in records if r.is_synthetic_demo)
    engine_info = get_spatial_engine_info()

    return {
        "data_source_label": (
            f"Aggregated from PostgreSQL/SQLite repository ({len(records)} parcels, "
            f"including {demo_count} synthetic demonstration records). "
            f"Engine: {engine_info['spatial_engine_mode']}."
        ),
        "spatial_engine": engine_info,
        "total_records": len(records),
        "synthetic_demo_records": demo_count,
        "total_mapped_parcels": len(records),
        "parcels_with_linked_documents": parcels_with_docs,
        "matched_records": len(matched_parcel_ids),
        "unmatched_records": max(0, len(records) - len(matched_parcel_ids)),
        "spatial_inconsistencies": len(issues),
        "overlapping_geometry_alerts": overlap_alerts,
        "pending_human_reviews": sum(priority_counts.values()),
        "historical_comparison_available": hist_available,
        "district_records": district_records,
        "verification_trends": [
            {"label": k.replace("_", " ").title(), "count": v, "secondary_count": 0}
            for k, v in sorted(status_counts.items())
        ],
        "document_processing": [
            {
                "label": k.replace("_", " ").title(),
                "count": v["total"],
                "secondary_count": v["matched"],
            }
            for k, v in sorted(doc_type_counts.items())
        ],
        "pending_analysis": [
            {"label": p.title(), "count": priority_counts.get(p, 0), "secondary_count": 0}
            for p in ("urgent", "high", "normal")
        ],
        "risk_distribution": [
            {"label": lvl.title(), "count": risk_counts.get(lvl, 0), "secondary_count": 0}
            for lvl in ("low", "medium", "high")
        ],
        "monthly_activity": [
            {"label": m, "count": c, "secondary_count": 0}
            for m, c in sorted(month_counts.items())
        ],
    }
