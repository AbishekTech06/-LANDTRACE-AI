from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.gis_intelligence import LandRecordHistory
from app.models.governance import VerificationRequest
from app.models.land import LandRecord
from app.models.user import User


def seed_phase05_demo_data(db: Session) -> None:
    """Seed synthetic historical snapshots and an overlapping synthetic parcel for GIS validation demos."""
    existing_history = db.scalar(select(func.count(LandRecordHistory.id))) or 0
    if existing_history > 0:
        return

    now = datetime.now(timezone.utc)

    # Ensure existing synthetic demo parcels carry clear subdivision & source provenance
    demo_parcels = list(
        db.scalars(select(LandRecord).where(LandRecord.is_synthetic_demo.is_(True))).all()
    )
    if not demo_parcels:
        return

    for rec in demo_parcels:
        rec.official_boundary_source = "synthetic_demo"
        if not rec.subdivision_number and "/" in rec.survey_number:
            rec.subdivision_number = rec.survey_number.split("/", 1)[1]
        db.add(rec)

    # Add an overlapping synthetic demo parcel in Bengaluru Urban if not already present
    overlap_parcel = db.scalar(
        select(LandRecord).where(LandRecord.survey_number == "KA-BLR-219/D")
    )
    if overlap_parcel is None:
        owner = db.get(User, demo_parcels[0].owner_id)
        if owner is not None:
            overlap_parcel = LandRecord(
                owner_id=owner.id,
                survey_number="KA-BLR-219/D",
                subdivision_number="D",
                title="Hebbal East Buffer Overlap (Demo)",
                state="Karnataka",
                district="Bengaluru Urban",
                taluk="Bengaluru North",
                village="Hebbal Amanikere",
                extent_acres=2.15,
                extent_hectares=0.87,
                land_type="agricultural",
                ownership_summary="Siddharth Kulkarni · Synthetic Overlap Demo",
                verification_status="flagged",
                risk_score=0.74,
                risk_level="high",
                is_synthetic_demo=True,
                official_boundary_source="synthetic_demo",
                geometry="POLYGON((77.588 13.046, 77.595 13.046, 77.595 13.052, 77.588 13.052, 77.588 13.046))",
                created_at=now - timedelta(days=4),
                updated_at=now - timedelta(days=4),
            )
            db.add(overlap_parcel)
            db.flush()
            db.add(
                VerificationRequest(
                    request_code="VR-2026-0007",
                    land_record_id=overlap_parcel.id,
                    citizen_id=owner.id,
                    status="pending",
                    priority="high",
                    ai_risk_indicators=[
                        {
                            "code": "SPATIAL_OVERLAP_CANDIDATE",
                            "severity": "high",
                            "detail": "Synthetic polygon overlaps KA-BLR-218/C boundary footprint.",
                        }
                    ],
                    submitted_at=now - timedelta(days=4),
                    updated_at=now - timedelta(days=4),
                )
            )

    # Seed dated synthetic history for KA-BLR-104/A and MH-PUN-089/B only
    by_survey = {r.survey_number: r for r in demo_parcels}

    if "KA-BLR-104/A" in by_survey:
        r1 = by_survey["KA-BLR-104/A"]
        db.add_all(
            [
                LandRecordHistory(
                    land_record_id=r1.id,
                    version_number=1,
                    effective_date=datetime(2019, 6, 15, tzinfo=timezone.utc),
                    owner_name="Siddharth Kulkarni · Synthetic Khata #441",
                    survey_number="KA-BLR-104",
                    subdivision_number="1",
                    extent_acres=4.50,
                    extent_hectares=1.821,
                    land_type="agricultural",
                    geometry="POLYGON((77.595 13.078, 77.6025 13.078, 77.6025 13.084, 77.595 13.084, 77.595 13.078))",
                    document_reference="SYN-BLR-2019-102",
                    change_summary="Initial synthetic survey record prior to road-widening subdivision.",
                    is_synthetic_demo=True,
                ),
                LandRecordHistory(
                    land_record_id=r1.id,
                    version_number=2,
                    effective_date=datetime(2024, 8, 14, tzinfo=timezone.utc),
                    owner_name=r1.ownership_summary,
                    survey_number=r1.survey_number,
                    subdivision_number="A",
                    extent_acres=r1.extent_acres,
                    extent_hectares=r1.extent_hectares,
                    land_type=r1.land_type,
                    geometry=r1.geometry,
                    document_reference="SYN-BLR-2024-441",
                    change_summary="Subdivision 'A' created; extent adjusted from 4.50 ac to 4.25 ac.",
                    is_synthetic_demo=True,
                ),
            ]
        )

    if "MH-PUN-089/B" in by_survey:
        r2 = by_survey["MH-PUN-089/B"]
        db.add_all(
            [
                LandRecordHistory(
                    land_record_id=r2.id,
                    version_number=1,
                    effective_date=datetime(2021, 3, 10, tzinfo=timezone.utc),
                    owner_name="M. Deshpande (Synthetic Prior Holder)",
                    survey_number="MH-PUN-089",
                    subdivision_number="1",
                    extent_acres=6.10,
                    extent_hectares=2.469,
                    land_type="agricultural",
                    geometry="POLYGON((73.776 18.556, 73.783 18.556, 73.783 18.562, 73.776 18.562, 73.776 18.556))",
                    document_reference="SYN-PUN-2021-319",
                    change_summary="Prior synthetic 7/12 agricultural holding before residential conversion.",
                    is_synthetic_demo=True,
                ),
                LandRecordHistory(
                    land_record_id=r2.id,
                    version_number=2,
                    effective_date=datetime(2025, 1, 20, tzinfo=timezone.utc),
                    owner_name=r2.ownership_summary,
                    survey_number=r2.survey_number,
                    subdivision_number="B",
                    extent_acres=r2.extent_acres,
                    extent_hectares=r2.extent_hectares,
                    land_type=r2.land_type,
                    geometry=r2.geometry,
                    document_reference="SYN-PUN-2025-882",
                    change_summary="Synthetic mutation transfer and eastern boundary expansion flagged for review.",
                    is_synthetic_demo=True,
                ),
            ]
        )

    db.commit()
