from typing import Any, Dict, List

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.gis_intelligence import (
    DocumentParcelMatch,
    SpatialRiskIndicator,
    SpatialValidationIssue,
)
from app.models.land import LandDocument, LandRecord


def synthesize_spatial_risks(
    db: Session,
    *,
    parcel: LandRecord,
    validation_issues: List[SpatialValidationIssue],
    historical_report: Dict[str, Any],
    persist: bool = True,
) -> Dict[str, Any]:
    """Assemble explainable spatial risks separating spatial quality, document conflicts, and official decisions."""
    if persist:
        db.execute(
            delete(SpatialRiskIndicator).where(
                SpatialRiskIndicator.land_record_id == parcel.id,
                SpatialRiskIndicator.verification_status == "pending_review",
            )
        )

    matches = list(
        db.scalars(
            select(DocumentParcelMatch).where(DocumentParcelMatch.land_record_id == parcel.id)
        ).all()
    )
    linked_docs = list(
        db.scalars(select(LandDocument).where(LandDocument.land_record_id == parcel.id)).all()
    )

    indicators: List[SpatialRiskIndicator] = []
    spatial_quality_issues: List[Dict[str, Any]] = []
    document_inconsistencies: List[Dict[str, Any]] = []

    for issue in validation_issues:
        spatial_quality_issues.append(
            {
                "id": issue.id,
                "issue_type": issue.issue_type,
                "severity": issue.severity,
                "spatial_operation": issue.spatial_operation,
                "evidence": issue.evidence,
                "calculation_details": issue.calculation_details,
                "recommended_action": issue.recommended_action,
            }
        )
        if issue.issue_type == "overlapping_parcels":
            indicators.append(
                SpatialRiskIndicator(
                    land_record_id=parcel.id,
                    risk_category="overlapping_geometry",
                    severity=issue.severity,
                    explanation=issue.evidence,
                    spatial_evidence=issue.calculation_details,
                    review_recommendation=issue.recommended_action,
                )
            )
        elif issue.issue_type in {"invalid_geometry", "self_intersection", "duplicate_geometry"}:
            indicators.append(
                SpatialRiskIndicator(
                    land_record_id=parcel.id,
                    risk_category="invalid_parcel_geometry",
                    severity="high",
                    explanation=issue.evidence,
                    spatial_evidence=issue.calculation_details,
                    review_recommendation=issue.recommended_action,
                )
            )
        elif issue.issue_type == "area_discrepancy":
            indicators.append(
                SpatialRiskIndicator(
                    land_record_id=parcel.id,
                    risk_category="land_extent_discrepancy",
                    severity=issue.severity,
                    explanation=issue.evidence,
                    spatial_evidence=issue.calculation_details,
                    review_recommendation=issue.recommended_action,
                )
            )

    for m in matches:
        for conflict in m.conflicting_fields or []:
            field = str(conflict.get("field", ""))
            document_inconsistencies.append(
                {
                    "document_id": m.document_id,
                    "field": field,
                    "document_value": conflict.get("document_value"),
                    "parcel_value": conflict.get("parcel_value"),
                }
            )
            cat = (
                "document_to_map_survey_mismatch"
                if field == "survey_number"
                else "inconsistent_administrative_location"
                if field in {"district", "taluk", "village"}
                else "land_extent_discrepancy"
            )
            indicators.append(
                SpatialRiskIndicator(
                    land_record_id=parcel.id,
                    risk_category=cat,
                    severity="high" if field == "survey_number" else "medium",
                    explanation=(
                        f"Linked Document #{m.document_id} reports {field}="
                        f"'{conflict.get('document_value')}' vs parcel '{conflict.get('parcel_value')}'."
                    ),
                    spatial_evidence={"document_id": m.document_id, "conflict": conflict},
                    related_document_id=m.document_id,
                    review_recommendation="Inspect OCR extracted field against official taluk survey register.",
                )
            )

    # Check unresolved historical boundary changes
    if historical_report.get("history_available"):
        boundary_diffs = [
            d
            for d in historical_report.get("differences", [])
            if d.get("change_type") == "boundary_shifted"
        ]
        if boundary_diffs and parcel.verification_status != "verified":
            indicators.append(
                SpatialRiskIndicator(
                    land_record_id=parcel.id,
                    risk_category="unresolved_historical_boundary_change",
                    severity="medium",
                    explanation=f"Historical boundary shift detected: {boundary_diffs[0].get('current_value')}.",
                    spatial_evidence=boundary_diffs[0],
                    review_recommendation="Verify subdivision mutation approval before certifying boundary.",
                )
            )

    if persist:
        for ind in indicators:
            db.add(ind)
        db.flush()

    return {
        "parcel_id": parcel.id,
        "survey_number": parcel.survey_number,
        "spatial_data_quality": spatial_quality_issues,
        "document_inconsistencies": document_inconsistencies,
        "potential_risk_indicators": [
            {
                "id": i.id,
                "risk_category": i.risk_category,
                "severity": i.severity,
                "explanation": i.explanation,
                "spatial_evidence": i.spatial_evidence,
                "related_document_id": i.related_document_id,
                "review_recommendation": i.review_recommendation,
                "verification_status": i.verification_status,
            }
            for i in indicators
        ],
        "official_verification_decisions": {
            "parcel_verification_status": parcel.verification_status,
            "linked_documents_count": len(linked_docs),
            "disclaimer": (
                "AI spatial risk indicators highlight data quality and consistency anomalies for human review. "
                "They never declare legal land ownership or conclusively establish fraud."
            ),
        },
    }
