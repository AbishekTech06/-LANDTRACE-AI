import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.governance import AuditLog, Notification, VerificationRequest
from app.models.land import LandDocument, LandRecord
from app.models.user import User, UserRole, VerificationStatus

DEMO_CITIZEN_EMAIL = "demo.citizen@landtrace.example.com"


def seed_phase03_demo_data(db: Session) -> None:
    """Seed synthetic demonstration land records, documents, and verification queue if empty."""
    existing = db.scalar(select(func.count(LandRecord.id))) or 0
    if existing > 0:
        return

    now = datetime.now(timezone.utc)

    demo_citizen = db.scalar(select(User).where(User.email == DEMO_CITIZEN_EMAIL))
    if demo_citizen is None:
        demo_citizen = User(
            full_name="Siddharth Kulkarni (Synthetic Demo)",
            email=DEMO_CITIZEN_EMAIL,
            mobile_number="+919800000001",
            # Synthetic placeholder account cannot be logged into with any hardcoded password
            password_hash=hash_password(secrets.token_urlsafe(32)),
            state="Karnataka",
            district="Bengaluru Urban",
            role=UserRole.CITIZEN.value,
            requested_role=UserRole.CITIZEN.value,
            verification_status=VerificationStatus.VERIFIED.value,
            terms_accepted=True,
            terms_accepted_at=now,
            is_active=True,
        )
        db.add(demo_citizen)
        db.flush()

    demo_records = [
        {
            "survey_number": "KA-BLR-104/A",
            "title": "Cauvery Agro Buffer Plot (Demo)",
            "state": "Karnataka",
            "district": "Bengaluru Urban",
            "taluk": "Yelahanka",
            "village": "Jakkur",
            "extent_acres": 4.25,
            "extent_hectares": 1.72,
            "land_type": "agricultural",
            "ownership_summary": "Siddharth Kulkarni · Synthetic Khata #441",
            "verification_status": "verified",
            "risk_score": 0.08,
            "risk_level": "low",
            "geometry": "POLYGON((77.595 13.078, 77.602 13.078, 77.602 13.084, 77.595 13.084, 77.595 13.078))",
            "doc_type": "rtc_pahani",
            "file_name": "jakkur_rtc_extract_demo.pdf",
            "doc_area": 4.25,
            "doc_owner": "Siddharth Kulkarni",
            "comparison_status": "matched",
            "req_status": "approved",
            "priority": "normal",
            "risk_indicators": [],
            "days_ago": 18,
        },
        {
            "survey_number": "KA-BLR-218/C",
            "title": "Hebbal Lake Catchment Parcel (Demo)",
            "state": "Karnataka",
            "district": "Bengaluru Urban",
            "taluk": "Bengaluru North",
            "village": "Hebbal Amanikere",
            "extent_acres": 2.80,
            "extent_hectares": 1.13,
            "land_type": "forest_buffer",
            "ownership_summary": "Siddharth Kulkarni · Joint Pattadar Demo",
            "verification_status": "pending",
            "risk_score": 0.44,
            "risk_level": "medium",
            "geometry": "POLYGON((77.584 13.044, 77.591 13.044, 77.591 13.050, 77.584 13.050, 77.584 13.044))",
            "doc_type": "sale_deed",
            "file_name": "hebbal_sale_deed_demo.pdf",
            "doc_area": 2.85,
            "doc_owner": "Siddharth Kulkarni",
            "comparison_status": "mismatch_detected",
            "req_status": "pending",
            "priority": "high",
            "risk_indicators": [
                {
                    "code": "AREA_VARIANCE",
                    "severity": "medium",
                    "detail": "Declared sale deed area (2.85 ac) differs by 0.05 ac from cadastre (2.80 ac).",
                },
                {
                    "code": "BUFFER_PROXIMITY",
                    "severity": "low",
                    "detail": "Parcel intersects seasonal lake watershed buffer zone.",
                },
            ],
            "days_ago": 5,
        },
        {
            "survey_number": "MH-PUN-089/B",
            "title": "Mula-Mutha Riparian Holding (Demo)",
            "state": "Maharashtra",
            "district": "Pune",
            "taluk": "Haveli",
            "village": "Baner",
            "extent_acres": 6.10,
            "extent_hectares": 2.47,
            "land_type": "residential",
            "ownership_summary": "Siddharth Kulkarni · 7/12 Extract Demo",
            "verification_status": "flagged",
            "risk_score": 0.81,
            "risk_level": "high",
            "geometry": "POLYGON((73.776 18.556, 73.784 18.556, 73.784 18.562, 73.776 18.562, 73.776 18.556))",
            "doc_type": "mutation_extract",
            "file_name": "baner_7_12_mutation_demo.pdf",
            "doc_area": 7.40,
            "doc_owner": "Unverified Co-Claimant Demo",
            "comparison_status": "mismatch_detected",
            "req_status": "pending",
            "priority": "urgent",
            "risk_indicators": [
                {
                    "code": "EXTENT_MISMATCH_CRITICAL",
                    "severity": "high",
                    "detail": "Document area (7.40 ac) exceeds cadastral extent (6.10 ac) by 21.3%.",
                },
                {
                    "code": "OWNER_DISCREPANCY",
                    "severity": "high",
                    "detail": "Claimant name on mutation extract does not match primary registry holder.",
                },
            ],
            "days_ago": 2,
        },
        {
            "survey_number": "TN-CHN-312/D",
            "title": "Adyar Coastal Shelterbelt (Demo)",
            "state": "Tamil Nadu",
            "district": "Chennai",
            "taluk": "Sholinganallur",
            "village": "Pallikaranai",
            "extent_acres": 3.50,
            "extent_hectares": 1.42,
            "land_type": "forest_buffer",
            "ownership_summary": "Siddharth Kulkarni · Patta #910 Demo",
            "verification_status": "verified",
            "risk_score": 0.14,
            "risk_level": "low",
            "geometry": "POLYGON((80.212 12.936, 80.220 12.936, 80.220 12.942, 80.212 12.942, 80.212 12.936))",
            "doc_type": "survey_sketch",
            "file_name": "pallikaranai_fmb_sketch_demo.pdf",
            "doc_area": 3.50,
            "doc_owner": "Siddharth Kulkarni",
            "comparison_status": "matched",
            "req_status": "approved",
            "priority": "normal",
            "risk_indicators": [],
            "days_ago": 24,
        },
        {
            "survey_number": "TG-HYD-514/E",
            "title": "Hussain Sagar Greenbelt Plot (Demo)",
            "state": "Telangana",
            "district": "Hyderabad",
            "taluk": "Khairatabad",
            "village": "Somajiguda",
            "extent_acres": 1.95,
            "extent_hectares": 0.79,
            "land_type": "commercial",
            "ownership_summary": "Siddharth Kulkarni · Dharani Demo",
            "verification_status": "correction_requested",
            "risk_score": 0.52,
            "risk_level": "medium",
            "geometry": "POLYGON((78.458 17.422, 78.465 17.422, 78.465 17.428, 78.458 17.428, 78.458 17.422))",
            "doc_type": "tax_receipt",
            "file_name": "somajiguda_tax_receipt_demo.pdf",
            "doc_area": 1.95,
            "doc_owner": "Siddharth Kulkarni",
            "comparison_status": "pending_review",
            "req_status": "correction_requested",
            "priority": "normal",
            "risk_indicators": [
                {
                    "code": "MISSING_SURVEY_SKETCH",
                    "severity": "medium",
                    "detail": "Sub-division sketch missing for commercial conversion.",
                }
            ],
            "days_ago": 9,
        },
        {
            "survey_number": "KL-ERN-118/F",
            "title": "Vembanad Spice Terrace (Demo)",
            "state": "Kerala",
            "district": "Ernakulam",
            "taluk": "Kanayannur",
            "village": "Edappally South",
            "extent_acres": 5.40,
            "extent_hectares": 2.19,
            "land_type": "agricultural",
            "ownership_summary": "Siddharth Kulkarni · Thandapper #72 Demo",
            "verification_status": "pending",
            "risk_score": 0.21,
            "risk_level": "low",
            "geometry": "POLYGON((76.308 10.022, 76.316 10.022, 76.316 10.028, 76.308 10.028, 76.308 10.022))",
            "doc_type": "rtc_pahani",
            "file_name": "edappally_land_record_demo.pdf",
            "doc_area": 5.40,
            "doc_owner": "Siddharth Kulkarni",
            "comparison_status": "matched",
            "req_status": "pending",
            "priority": "normal",
            "risk_indicators": [],
            "days_ago": 3,
        },
    ]

    for idx, item in enumerate(demo_records, start=1):
        created_ts = now - timedelta(days=item["days_ago"])
        record = LandRecord(
            owner_id=demo_citizen.id,
            survey_number=item["survey_number"],
            title=item["title"],
            state=item["state"],
            district=item["district"],
            taluk=item["taluk"],
            village=item["village"],
            extent_acres=item["extent_acres"],
            extent_hectares=item["extent_hectares"],
            land_type=item["land_type"],
            ownership_summary=item["ownership_summary"],
            verification_status=item["verification_status"],
            risk_score=item["risk_score"],
            risk_level=item["risk_level"],
            is_synthetic_demo=True,
            geometry=item["geometry"],
            created_at=created_ts,
            updated_at=created_ts,
        )
        db.add(record)
        db.flush()

        doc_hash = hashlib.sha256(
            f"{item['survey_number']}:{item['file_name']}".encode("utf-8")
        ).hexdigest()
        doc = LandDocument(
            land_record_id=record.id,
            uploaded_by_id=demo_citizen.id,
            document_type=item["doc_type"],
            file_name=item["file_name"],
            file_size_bytes=245760 + idx * 14200,
            document_hash=doc_hash,
            extracted_fields={
                "survey_number": item["survey_number"],
                "declared_owner": item["doc_owner"],
                "declared_area_acres": item["doc_area"],
                "district": item["district"],
                "village": item["village"],
                "registration_year": 2023 + (idx % 3),
            },
            comparison_status=item["comparison_status"],
            uploaded_at=created_ts,
        )
        db.add(doc)

        vr = VerificationRequest(
            request_code=f"VR-2026-000{idx}",
            land_record_id=record.id,
            citizen_id=demo_citizen.id,
            status=item["req_status"],
            priority=item["priority"],
            ai_risk_indicators=item["risk_indicators"],
            review_comments=(
                "Verified against synthetic district cadastre."
                if item["req_status"] == "approved"
                else None
            ),
            submitted_at=created_ts,
            reviewed_at=created_ts if item["req_status"] == "approved" else None,
            updated_at=created_ts,
        )
        db.add(vr)

        db.add(
            AuditLog(
                actor_id=demo_citizen.id,
                actor_email=demo_citizen.email,
                actor_role="citizen",
                action="DEMO_RECORD_SEEDED",
                target_type="land_record",
                target_id=item["survey_number"],
                details={
                    "synthetic_demo": True,
                    "district": item["district"],
                    "status": item["verification_status"],
                },
                created_at=created_ts,
            )
        )

    db.add(
        Notification(
            user_id=demo_citizen.id,
            title="Synthetic Demonstration Registry Ready",
            message="6 synthetic demonstration parcels across 5 states were seeded for GIS and queue inspection.",
            category="system",
            is_read=False,
            created_at=now,
        )
    )
    db.commit()
