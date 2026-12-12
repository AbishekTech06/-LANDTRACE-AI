import hashlib
import secrets
from collections import defaultdict
from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from shapely import wkt as shapely_wkt
from shapely.geometry import Polygon
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.security import utc_now
from app.models.governance import AuditLog, Notification, OfficerAssignment, VerificationRequest
from app.models.land import LandDocument, LandRecord
from app.models.user import User, UserRole, VerificationStatus
from app.schemas.dashboards import (
    AdminDashboardStats,
    AdminUserAuthorizationInput,
    AnalyticsSeriesPoint,
    AuditLogRead,
    CitizenDashboardStats,
    DistrictStatItem,
    DocumentFieldComparison,
    GisParcelFeature,
    LandAnalyticsResponse,
    LandDocumentCreate,
    LandDocumentRead,
    LandRecordCreate,
    LandRecordRead,
    NotificationRead,
    OfficerDashboardStats,
    OfficerDecisionInput,
    PaginatedResponse,
    VerificationRequestRead,
    VerificationWorkspaceDetail,
)
from app.schemas.user import UserRead


def record_audit(
    db: Session,
    *,
    actor: User,
    action: str,
    target_type: str,
    target_id: str,
    details: Optional[Dict[str, object]] = None,
) -> AuditLog:
    entry = AuditLog(
        actor_id=actor.id,
        actor_email=actor.email,
        actor_role=actor.role,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details or {},
    )
    db.add(entry)
    return entry


def _to_land_record_read(db: Session, record: LandRecord) -> LandRecordRead:
    geom = shapely_wkt.loads(record.geometry)
    centroid = geom.centroid
    doc_count = (
        db.scalar(select(func.count(LandDocument.id)).where(LandDocument.land_record_id == record.id))
        or 0
    )
    return LandRecordRead(
        id=record.id,
        owner_id=record.owner_id,
        survey_number=record.survey_number,
        title=record.title,
        state=record.state,
        district=record.district,
        taluk=record.taluk,
        village=record.village,
        extent_acres=record.extent_acres,
        extent_hectares=record.extent_hectares,
        land_type=record.land_type,
        ownership_summary=record.ownership_summary,
        verification_status=record.verification_status,
        risk_score=record.risk_score,
        risk_level=record.risk_level,
        is_synthetic_demo=record.is_synthetic_demo,
        geometry=record.geometry,
        centroid_lat=round(centroid.y, 6),
        centroid_lng=round(centroid.x, 6),
        document_count=doc_count,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def _to_verification_read(db: Session, vr: VerificationRequest) -> VerificationRequestRead:
    record = db.get(LandRecord, vr.land_record_id)
    assert record is not None
    assignment = db.scalar(
        select(OfficerAssignment).where(
            OfficerAssignment.verification_request_id == vr.id,
            OfficerAssignment.is_active.is_(True),
        )
    )
    officer_email: Optional[str] = None
    if assignment is not None:
        officer = db.get(User, assignment.officer_id)
        officer_email = officer.email if officer else None

    return VerificationRequestRead(
        id=vr.id,
        request_code=vr.request_code,
        land_record_id=vr.land_record_id,
        citizen_id=vr.citizen_id,
        survey_number=record.survey_number,
        parcel_title=record.title,
        state=record.state,
        district=record.district,
        village=record.village,
        extent_acres=record.extent_acres,
        status=vr.status,
        priority=vr.priority,
        risk_score=record.risk_score,
        risk_level=record.risk_level,
        ai_risk_indicators=vr.ai_risk_indicators,
        review_comments=vr.review_comments,
        assigned_officer_id=assignment.officer_id if assignment else None,
        assigned_officer_email=officer_email,
        is_synthetic_demo=record.is_synthetic_demo,
        submitted_at=vr.submitted_at,
        reviewed_at=vr.reviewed_at,
    )


def _compute_district_stats(records: List[LandRecord]) -> List[DistrictStatItem]:
    buckets: Dict[Tuple[str, str], Dict[str, int]] = defaultdict(
        lambda: {"total": 0, "verified": 0, "pending": 0, "flagged": 0}
    )
    for rec in records:
        key = (rec.state, rec.district)
        buckets[key]["total"] += 1
        if rec.verification_status == "verified":
            buckets[key]["verified"] += 1
        elif rec.verification_status in {"flagged", "rejected", "correction_requested"}:
            buckets[key]["flagged"] += 1
        else:
            buckets[key]["pending"] += 1

    return [
        DistrictStatItem(
            state=state,
            district=district,
            total_records=counts["total"],
            verified_count=counts["verified"],
            pending_count=counts["pending"],
            flagged_count=counts["flagged"],
        )
        for (state, district), counts in sorted(buckets.items(), key=lambda x: -x[1]["total"])
    ]


# === Citizen Services ===


def get_citizen_dashboard(db: Session, current_user: User) -> CitizenDashboardStats:
    total_parcels = (
        db.scalar(select(func.count(LandRecord.id)).where(LandRecord.owner_id == current_user.id))
        or 0
    )
    verified_parcels = (
        db.scalar(
            select(func.count(LandRecord.id)).where(
                LandRecord.owner_id == current_user.id,
                LandRecord.verification_status == "verified",
            )
        )
        or 0
    )
    uploaded_docs = (
        db.scalar(
            select(func.count(LandDocument.id)).where(
                LandDocument.uploaded_by_id == current_user.id
            )
        )
        or 0
    )
    pending_apps = (
        db.scalar(
            select(func.count(VerificationRequest.id)).where(
                VerificationRequest.citizen_id == current_user.id,
                VerificationRequest.status.in_(["pending", "in_review"]),
            )
        )
        or 0
    )
    correction_count = (
        db.scalar(
            select(func.count(VerificationRequest.id)).where(
                VerificationRequest.citizen_id == current_user.id,
                VerificationRequest.status == "correction_requested",
            )
        )
        or 0
    )
    unread_notif = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )
    recent_logs = db.scalars(
        select(AuditLog)
        .where(AuditLog.actor_id == current_user.id)
        .order_by(AuditLog.created_at.desc())
        .limit(8)
    ).all()

    return CitizenDashboardStats(
        total_registered_parcels=total_parcels,
        uploaded_documents=uploaded_docs,
        verified_parcels=verified_parcels,
        pending_applications=pending_apps,
        correction_requested_count=correction_count,
        unread_notifications=unread_notif,
        recent_activities=[AuditLogRead.model_validate(log) for log in recent_logs],
    )


def list_citizen_records(
    db: Session,
    current_user: User,
    *,
    q: Optional[str],
    district: Optional[str],
    status_filter: Optional[str],
    page: int,
    page_size: int,
) -> PaginatedResponse[LandRecordRead]:
    stmt = select(LandRecord).where(LandRecord.owner_id == current_user.id)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                LandRecord.survey_number.ilike(like),
                LandRecord.title.ilike(like),
                LandRecord.village.ilike(like),
            )
        )
    if district:
        stmt = stmt.where(LandRecord.district == district)
    if status_filter:
        stmt = stmt.where(LandRecord.verification_status == status_filter)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(LandRecord.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[LandRecordRead](
        items=[_to_land_record_read(db, row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def create_citizen_land_record(
    db: Session,
    current_user: User,
    payload: LandRecordCreate,
) -> LandRecordRead:
    existing = db.scalar(
        select(LandRecord).where(LandRecord.survey_number == payload.survey_number.strip())
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Survey number '{payload.survey_number}' already exists.",
        )

    extent_hectares = round(payload.extent_acres * 0.404686, 3)
    record = LandRecord(
        owner_id=current_user.id,
        survey_number=payload.survey_number.strip(),
        title=payload.title.strip(),
        state=payload.state.strip(),
        district=payload.district.strip(),
        taluk=payload.taluk.strip(),
        village=payload.village.strip(),
        extent_acres=payload.extent_acres,
        extent_hectares=extent_hectares,
        land_type=payload.land_type,
        ownership_summary=payload.ownership_summary.strip(),
        verification_status="pending",
        risk_score=0.18,
        risk_level="low",
        is_synthetic_demo=False,
        geometry=payload.geometry,
    )
    db.add(record)
    db.flush()

    req_code = f"VR-2026-{secrets.randbelow(9000) + 1000}-{record.id}"
    vr = VerificationRequest(
        request_code=req_code,
        land_record_id=record.id,
        citizen_id=current_user.id,
        status="pending",
        priority="normal",
        ai_risk_indicators=[],
    )
    db.add(vr)
    db.add(
        Notification(
            user_id=current_user.id,
            title="Land Record Submitted for Verification",
            message=f"Survey {record.survey_number} ({record.district}) queued under {req_code}.",
            category="verification",
        )
    )
    record_audit(
        db,
        actor=current_user,
        action="LAND_RECORD_SUBMITTED",
        target_type="land_record",
        target_id=record.survey_number,
        details={"district": record.district, "request_code": req_code},
    )
    db.commit()
    db.refresh(record)
    return _to_land_record_read(db, record)


def get_citizen_record_detail(
    db: Session, current_user: User, record_id: int
) -> tuple[LandRecordRead, List[LandDocumentRead]]:
    record = db.get(LandRecord, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Land record not found.")
    if record.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another citizen's land record.",
        )
    docs = db.scalars(
        select(LandDocument)
        .where(LandDocument.land_record_id == record.id)
        .order_by(LandDocument.uploaded_at.desc())
    ).all()
    return _to_land_record_read(db, record), [LandDocumentRead.model_validate(d) for d in docs]


def attach_citizen_document(
    db: Session,
    current_user: User,
    record_id: int,
    payload: LandDocumentCreate,
) -> LandDocumentRead:
    record = db.get(LandRecord, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Land record not found.")
    if record.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to upload documents for another citizen's parcel.",
        )

    area_delta = abs(payload.declared_area_acres - record.extent_acres)
    owner_match = payload.declared_owner.strip().lower() in record.ownership_summary.lower()
    comparison_status = "matched" if (area_delta <= 0.1 and owner_match) else "mismatch_detected"

    doc_hash = hashlib.sha256(
        f"{record.survey_number}:{payload.file_name}:{utc_now().isoformat()}".encode("utf-8")
    ).hexdigest()
    doc = LandDocument(
        land_record_id=record.id,
        uploaded_by_id=current_user.id,
        document_type=payload.document_type,
        file_name=payload.file_name.strip(),
        file_size_bytes=payload.file_size_bytes,
        document_hash=doc_hash,
        extracted_fields={
            "survey_number": record.survey_number,
            "declared_owner": payload.declared_owner.strip(),
            "declared_area_acres": payload.declared_area_acres,
            "district": record.district,
            "village": record.village,
            "registration_year": payload.registration_year,
        },
        comparison_status=comparison_status,
    )
    db.add(doc)

    # Update risk indicators on the latest verification request if a mismatch was detected
    latest_vr = db.scalar(
        select(VerificationRequest)
        .where(VerificationRequest.land_record_id == record.id)
        .order_by(VerificationRequest.submitted_at.desc())
    )
    if latest_vr is not None and comparison_status == "mismatch_detected":
        indicators = list(latest_vr.ai_risk_indicators or [])
        if area_delta > 0.1:
            indicators.append(
                {
                    "code": "AREA_VARIANCE",
                    "severity": "medium" if area_delta < 0.5 else "high",
                    "detail": f"Uploaded document declares {payload.declared_area_acres} ac vs record {record.extent_acres} ac.",
                }
            )
            record.risk_score = max(record.risk_score, 0.58)
            record.risk_level = "high" if area_delta >= 0.5 else "medium"
        if not owner_match:
            indicators.append(
                {
                    "code": "OWNER_NAME_VARIANCE",
                    "severity": "medium",
                    "detail": f"Document holder '{payload.declared_owner}' differs from ownership summary.",
                }
            )
            record.risk_score = max(record.risk_score, 0.52)
            record.risk_level = "medium"
        latest_vr.ai_risk_indicators = indicators
        if latest_vr.status == "correction_requested":
            latest_vr.status = "pending"
            record.verification_status = "pending"

    record_audit(
        db,
        actor=current_user,
        action="DOCUMENT_UPLOADED",
        target_type="land_record",
        target_id=record.survey_number,
        details={"file_name": doc.file_name, "comparison_status": comparison_status},
    )
    db.commit()
    db.refresh(doc)
    return LandDocumentRead.model_validate(doc)


def list_citizen_applications(
    db: Session,
    current_user: User,
    *,
    page: int,
    page_size: int,
) -> PaginatedResponse[VerificationRequestRead]:
    stmt = select(VerificationRequest).where(VerificationRequest.citizen_id == current_user.id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(VerificationRequest.submitted_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[VerificationRequestRead](
        items=[_to_verification_read(db, r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


# === Revenue Officer Services ===


def _visible_verification_stmt(current_user: User):
    stmt = select(VerificationRequest).join(
        LandRecord, VerificationRequest.land_record_id == LandRecord.id
    )
    if current_user.role == UserRole.ADMINISTRATOR.value:
        return stmt

    assigned_to_me = select(OfficerAssignment.verification_request_id).where(
        OfficerAssignment.officer_id == current_user.id,
        OfficerAssignment.is_active.is_(True),
    )
    assigned_to_anyone = select(OfficerAssignment.verification_request_id).where(
        OfficerAssignment.is_active.is_(True)
    )
    return stmt.where(
        or_(
            VerificationRequest.id.in_(assigned_to_me),
            ~VerificationRequest.id.in_(assigned_to_anyone),
        )
    )


def get_officer_dashboard(db: Session, current_user: User) -> OfficerDashboardStats:
    visible_ids = select(VerificationRequest.id).where(
        VerificationRequest.id.in_(
            select(VerificationRequest.id).where(
                VerificationRequest.id.in_(
                    select(_visible_verification_stmt(current_user).subquery().c.id)
                )
            )
        )
    )
    pending_count = (
        db.scalar(
            select(func.count(VerificationRequest.id)).where(
                VerificationRequest.id.in_(visible_ids),
                VerificationRequest.status.in_(["pending", "in_review"]),
            )
        )
        or 0
    )
    assigned_count = (
        db.scalar(
            select(func.count(OfficerAssignment.id)).where(
                OfficerAssignment.officer_id == current_user.id,
                OfficerAssignment.is_active.is_(True),
            )
        )
        or 0
    )
    completed_count = (
        db.scalar(
            select(func.count(VerificationRequest.id)).where(
                VerificationRequest.id.in_(visible_ids),
                VerificationRequest.status.in_(["approved", "rejected"]),
            )
        )
        or 0
    )
    flagged_count = (
        db.scalar(
            select(func.count(LandRecord.id)).where(
                LandRecord.verification_status.in_(["flagged", "correction_requested"])
                | (LandRecord.risk_level == "high")
            )
        )
        or 0
    )
    all_records = list(db.scalars(select(LandRecord)).all())
    recent_logs = db.scalars(
        select(AuditLog)
        .where(
            or_(
                AuditLog.actor_id == current_user.id,
                AuditLog.action.in_(
                    [
                        "VERIFICATION_APPROVED",
                        "VERIFICATION_REJECTED",
                        "CORRECTION_REQUESTED",
                        "CASE_CLAIMED",
                    ]
                ),
            )
        )
        .order_by(AuditLog.created_at.desc())
        .limit(10)
    ).all()

    return OfficerDashboardStats(
        pending_document_verifications=pending_count,
        assigned_requests=assigned_count,
        completed_verifications=completed_count,
        flagged_inconsistencies=flagged_count,
        district_stats=_compute_district_stats(all_records),
        recent_activities=[AuditLogRead.model_validate(log) for log in recent_logs],
    )


def list_officer_verifications(
    db: Session,
    current_user: User,
    *,
    status_filter: Optional[str],
    priority: Optional[str],
    district: Optional[str],
    q: Optional[str],
    assigned_only: bool,
    page: int,
    page_size: int,
) -> PaginatedResponse[VerificationRequestRead]:
    stmt = _visible_verification_stmt(current_user)
    if assigned_only:
        my_ids = select(OfficerAssignment.verification_request_id).where(
            OfficerAssignment.officer_id == current_user.id,
            OfficerAssignment.is_active.is_(True),
        )
        stmt = stmt.where(VerificationRequest.id.in_(my_ids))
    if status_filter:
        stmt = stmt.where(VerificationRequest.status == status_filter)
    if priority:
        stmt = stmt.where(VerificationRequest.priority == priority)
    if district:
        stmt = stmt.where(LandRecord.district == district)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                VerificationRequest.request_code.ilike(like),
                LandRecord.survey_number.ilike(like),
                LandRecord.title.ilike(like),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(VerificationRequest.submitted_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[VerificationRequestRead](
        items=[_to_verification_read(db, r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def _assert_officer_case_access(
    db: Session, current_user: User, request_id: int
) -> tuple[VerificationRequest, LandRecord, Optional[OfficerAssignment]]:
    vr = db.get(VerificationRequest, request_id)
    if vr is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Verification request not found."
        )
    record = db.get(LandRecord, vr.land_record_id)
    assert record is not None
    assignment = db.scalar(
        select(OfficerAssignment).where(
            OfficerAssignment.verification_request_id == vr.id,
            OfficerAssignment.is_active.is_(True),
        )
    )
    if (
        assignment is not None
        and assignment.officer_id != current_user.id
        and current_user.role != UserRole.ADMINISTRATOR.value
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This verification case is assigned to another Revenue Officer.",
        )
    return vr, record, assignment


def get_officer_workspace_detail(
    db: Session, current_user: User, request_id: int
) -> VerificationWorkspaceDetail:
    vr, record, _assignment = _assert_officer_case_access(db, current_user, request_id)
    docs = list(
        db.scalars(
            select(LandDocument)
            .where(LandDocument.land_record_id == record.id)
            .order_by(LandDocument.uploaded_at.desc())
        ).all()
    )
    comparisons: List[DocumentFieldComparison] = []
    if docs:
        primary_doc = docs[0]
        ef = primary_doc.extracted_fields or {}
        doc_area = float(ef.get("declared_area_acres", record.extent_acres))
        doc_owner = str(ef.get("declared_owner", ""))
        comparisons = [
            DocumentFieldComparison(
                field_name="Survey Number",
                record_value=record.survey_number,
                document_value=str(ef.get("survey_number", "")),
                matches=str(ef.get("survey_number", "")).strip() == record.survey_number,
            ),
            DocumentFieldComparison(
                field_name="District",
                record_value=record.district,
                document_value=str(ef.get("district", "")),
                matches=str(ef.get("district", "")).strip().lower() == record.district.lower(),
            ),
            DocumentFieldComparison(
                field_name="Land Extent (Acres)",
                record_value=f"{record.extent_acres:.2f}",
                document_value=f"{doc_area:.2f}",
                matches=abs(doc_area - record.extent_acres) <= 0.1,
            ),
            DocumentFieldComparison(
                field_name="Registered Owner",
                record_value=record.ownership_summary,
                document_value=doc_owner,
                matches=doc_owner.lower() in record.ownership_summary.lower() if doc_owner else False,
            ),
        ]

    audit_history = list(
        db.scalars(
            select(AuditLog)
            .where(
                or_(
                    AuditLog.target_id == vr.request_code,
                    AuditLog.target_id == record.survey_number,
                )
            )
            .order_by(AuditLog.created_at.desc())
            .limit(15)
        ).all()
    )
    return VerificationWorkspaceDetail(
        request=_to_verification_read(db, vr),
        land_record=_to_land_record_read(db, record),
        documents=[LandDocumentRead.model_validate(d) for d in docs],
        field_comparisons=comparisons,
        audit_history=[AuditLogRead.model_validate(a) for a in audit_history],
    )


def claim_verification_case(
    db: Session, current_user: User, request_id: int
) -> VerificationRequestRead:
    vr, record, assignment = _assert_officer_case_access(db, current_user, request_id)
    if assignment is None:
        assignment = OfficerAssignment(
            verification_request_id=vr.id,
            officer_id=current_user.id,
            assigned_by_id=current_user.id,
            district=record.district,
        )
        db.add(assignment)
    if vr.status == "pending":
        vr.status = "in_review"
    record_audit(
        db,
        actor=current_user,
        action="CASE_CLAIMED",
        target_type="verification_request",
        target_id=vr.request_code,
        details={"survey_number": record.survey_number, "district": record.district},
    )
    db.commit()
    db.refresh(vr)
    return _to_verification_read(db, vr)


def decide_verification_case(
    db: Session,
    current_user: User,
    request_id: int,
    payload: OfficerDecisionInput,
) -> VerificationRequestRead:
    vr, record, assignment = _assert_officer_case_access(db, current_user, request_id)
    if assignment is None:
        db.add(
            OfficerAssignment(
                verification_request_id=vr.id,
                officer_id=current_user.id,
                assigned_by_id=current_user.id,
                district=record.district,
            )
        )

    now = utc_now()
    if payload.action == "approve":
        vr.status = "approved"
        record.verification_status = "verified"
        audit_action = "VERIFICATION_APPROVED"
        notif_title = f"Parcel {record.survey_number} Verified"
    elif payload.action == "reject":
        vr.status = "rejected"
        record.verification_status = "rejected"
        audit_action = "VERIFICATION_REJECTED"
        notif_title = f"Parcel {record.survey_number} Verification Rejected"
    else:
        vr.status = "correction_requested"
        record.verification_status = "correction_requested"
        audit_action = "CORRECTION_REQUESTED"
        notif_title = f"Corrections Requested for {record.survey_number}"

    vr.review_comments = payload.review_comments.strip()
    vr.reviewed_at = now

    db.add(
        Notification(
            user_id=vr.citizen_id,
            title=notif_title,
            message=f"[{vr.request_code}] Officer remarks: {vr.review_comments}",
            category="verification",
        )
    )
    record_audit(
        db,
        actor=current_user,
        action=audit_action,
        target_type="verification_request",
        target_id=vr.request_code,
        details={
            "survey_number": record.survey_number,
            "decision": payload.action,
            "comments": vr.review_comments,
        },
    )
    db.commit()
    db.refresh(vr)
    return _to_verification_read(db, vr)


# === Administrator Services ===


def get_admin_dashboard(db: Session) -> AdminDashboardStats:
    total_users = db.scalar(select(func.count(User.id))) or 0
    total_records = db.scalar(select(func.count(LandRecord.id))) or 0
    total_demo = (
        db.scalar(select(func.count(LandRecord.id)).where(LandRecord.is_synthetic_demo.is_(True)))
        or 0
    )
    total_docs = db.scalar(select(func.count(LandDocument.id))) or 0
    pending_approvals = (
        db.scalar(
            select(func.count(User.id)).where(
                User.verification_status == VerificationStatus.PENDING_VERIFICATION.value
            )
        )
        or 0
    )
    suspicious_records = (
        db.scalar(
            select(func.count(LandRecord.id)).where(
                or_(
                    LandRecord.risk_level == "high",
                    LandRecord.verification_status == "flagged",
                )
            )
        )
        or 0
    )
    verified_records = (
        db.scalar(
            select(func.count(LandRecord.id)).where(LandRecord.verification_status == "verified")
        )
        or 0
    )
    pending_records = (
        db.scalar(
            select(func.count(LandRecord.id)).where(
                LandRecord.verification_status.in_(["pending", "correction_requested"])
            )
        )
        or 0
    )
    all_records = list(db.scalars(select(LandRecord)).all())
    recent_logs = db.scalars(
        select(AuditLog).order_by(AuditLog.created_at.desc()).limit(12)
    ).all()

    return AdminDashboardStats(
        total_users=total_users,
        total_land_records=total_records,
        total_demo_records=total_demo,
        total_uploaded_documents=total_docs,
        pending_officer_approvals=pending_approvals,
        suspicious_records=suspicious_records,
        verified_records=verified_records,
        pending_records=pending_records,
        district_analytics=_compute_district_stats(all_records),
        recent_activities=[AuditLogRead.model_validate(log) for log in recent_logs],
    )


def list_admin_users(
    db: Session,
    *,
    q: Optional[str],
    role: Optional[str],
    verification_status: Optional[str],
    page: int,
    page_size: int,
) -> PaginatedResponse[UserRead]:
    stmt = select(User)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(User.full_name.ilike(like), User.email.ilike(like), User.district.ilike(like))
        )
    if role:
        stmt = stmt.where(User.role == role)
    if verification_status:
        stmt = stmt.where(User.verification_status == verification_status)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[UserRead](
        items=[UserRead.model_validate(u) for u in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def authorize_user_by_admin(
    db: Session,
    *,
    admin_user: User,
    target_user_id: int,
    payload: AdminUserAuthorizationInput,
) -> UserRead:
    target = db.get(User, target_user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if target.id == admin_user.id and (
        payload.role != UserRole.ADMINISTRATOR or not payload.is_active
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot demote or deactivate their own active account.",
        )

    previous_role = target.role
    target.role = payload.role.value
    target.verification_status = payload.verification_status.value
    target.is_active = payload.is_active
    db.add(target)

    db.add(
        Notification(
            user_id=target.id,
            title="Account Authorization Updated",
            message=(
                f"Your LandTrace AI role is now {target.role.replace('_', ' ').title()} "
                f"({target.verification_status.replace('_', ' ')})."
            ),
            category="security",
        )
    )
    record_audit(
        db,
        actor=admin_user,
        action="USER_AUTHORIZATION_UPDATED",
        target_type="user",
        target_id=target.email,
        details={
            "previous_role": previous_role,
            "new_role": target.role,
            "verification_status": target.verification_status,
            "is_active": target.is_active,
        },
    )
    db.commit()
    db.refresh(target)
    return UserRead.model_validate(target)


def list_audit_logs(
    db: Session,
    *,
    action: Optional[str],
    actor_role: Optional[str],
    q: Optional[str],
    page: int,
    page_size: int,
) -> PaginatedResponse[AuditLogRead]:
    stmt = select(AuditLog)
    if action:
        stmt = stmt.where(AuditLog.action == action)
    if actor_role:
        stmt = stmt.where(AuditLog.actor_role == actor_role)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                AuditLog.actor_email.ilike(like),
                AuditLog.target_id.ilike(like),
                AuditLog.action.ilike(like),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(AuditLog.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[AuditLogRead](
        items=[AuditLogRead.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


# === Notification Services ===


def list_user_notifications(
    db: Session, current_user: User, *, page: int, page_size: int
) -> PaginatedResponse[NotificationRead]:
    stmt = select(Notification).where(Notification.user_id == current_user.id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(Notification.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[NotificationRead](
        items=[NotificationRead.model_validate(n) for n in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def mark_notification_read(
    db: Session, current_user: User, notification_id: int
) -> NotificationRead:
    notif = db.get(Notification, notification_id)
    if notif is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    if notif.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot modify another user's notification.",
        )
    notif.is_read = True
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return NotificationRead.model_validate(notif)


def mark_all_notifications_read(db: Session, current_user: User) -> int:
    rows = list(
        db.scalars(
            select(Notification).where(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False),
            )
        ).all()
    )
    for item in rows:
        item.is_read = True
        db.add(item)
    db.commit()
    return len(rows)
