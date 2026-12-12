import re
from typing import Dict, List

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.document_intelligence import (
    DocumentRiskIndicator,
    DuplicateMatch,
    ExtractedLandField,
)
from app.models.land import LandDocument, LandRecord


def _parse_acres(raw_extent: str | None) -> float | None:
    if not raw_extent:
        return None
    m = re.search(r"([0-9]+(?:\.[0-9]+)?)", raw_extent)
    if not m:
        return None
    val = float(m.group(1))
    lower = raw_extent.lower()
    if "hectare" in lower or re.search(r"\bha\b", lower) or "ஹெக்டேர்" in lower:
        return round(val * 2.47105, 3)
    if "cent" in lower or "சென்ட்" in lower:
        return round(val / 100.0, 3)
    return val


def analyze_document_risks(
    db: Session,
    *,
    document: LandDocument,
    duplicate_matches: List[DuplicateMatch],
) -> List[DocumentRiskIndicator]:
    """Generate explainable risk indicators. Never represents legal proof of fraud."""
    db.execute(
        delete(DocumentRiskIndicator).where(DocumentRiskIndicator.document_id == document.id)
    )

    fields = db.scalars(
        select(ExtractedLandField).where(ExtractedLandField.document_id == document.id)
    ).all()
    fmap: Dict[str, ExtractedLandField] = {f.field_key: f for f in fields}

    def val(key: str) -> str | None:
        f = fmap.get(key)
        return (f.corrected_value or f.normalized_value) if f else None

    ocr_conf = float(document.ocr_confidence or 0.0)
    indicators: List[DocumentRiskIndicator] = []

    # 1. Classification check
    if document.predicted_document_type == "unknown_non_land":
        indicators.append(
            DocumentRiskIndicator(
                document_id=document.id,
                risk_category="unrecognized_document_type",
                severity="high",
                risk_score=0.72,
                reason="Document lacks recognizable land-registry vocabulary and was not classified as a standard land record.",
                supporting_references=[{"document_id": document.id, "page": 1}],
                ocr_confidence=ocr_conf,
                recommended_action="Confirm uploaded file is a genuine land document before verification.",
            )
        )

    # 2. OCR Confidence check
    low_conf_fields = [f.field_label for f in fields if f.is_low_confidence]
    if ocr_conf < 0.72 or low_conf_fields:
        indicators.append(
            DocumentRiskIndicator(
                document_id=document.id,
                risk_category="low_ocr_confidence",
                severity="medium",
                risk_score=0.42,
                reason=(
                    f"Average OCR confidence is {ocr_conf:.0%}"
                    + (
                        f"; low-confidence fields requiring manual confirmation: {', '.join(low_conf_fields)}."
                        if low_conf_fields
                        else "."
                    )
                ),
                supporting_references=[{"document_id": document.id}],
                ocr_confidence=ocr_conf,
                recommended_action="Inspect original scan and manually verify highlighted fields.",
            )
        )

    # 3. Missing Registration Reference for registered deeds/ECs
    if document.predicted_document_type in {"sale_deed", "encumbrance_certificate"} and not val(
        "registration_reference"
    ):
        indicators.append(
            DocumentRiskIndicator(
                document_id=document.id,
                risk_category="missing_registration_reference",
                severity="medium",
                risk_score=0.48,
                reason="Registered deed/certificate is missing an extractable Registration Reference or Document Number.",
                supporting_references=[{"document_id": document.id}],
                ocr_confidence=ocr_conf,
                recommended_action="Locate SRO document number on the original page and enter manually.",
            )
        )

    # 4. Duplicate Indicators
    for dup in duplicate_matches:
        if dup.match_category in {"exact_duplicate", "near_duplicate"}:
            indicators.append(
                DocumentRiskIndicator(
                    document_id=document.id,
                    risk_category="duplicate_document_indicator",
                    severity="high" if dup.match_category == "exact_duplicate" else "medium",
                    risk_score=0.80 if dup.match_category == "exact_duplicate" else 0.56,
                    reason=f"{dup.match_category.replace('_', ' ').title()} detected with Document #{dup.matched_document_id}: {'; '.join(dup.match_reasons)}",
                    supporting_references=[
                        {"document_id": document.id},
                        {"matched_document_id": dup.matched_document_id},
                    ],
                    ocr_confidence=ocr_conf,
                    recommended_action="Review both documents side-by-side; do not auto-merge without human sign-off.",
                )
            )

    # 5. Consistency against linked LandRecord (if attached)
    if document.land_record_id is not None:
        record = db.get(LandRecord, document.land_record_id)
        if record is not None:
            ext_survey = val("survey_number")
            if ext_survey and ext_survey.upper() != record.survey_number.upper():
                indicators.append(
                    DocumentRiskIndicator(
                        document_id=document.id,
                        risk_category="survey_number_mismatch",
                        severity="high",
                        risk_score=0.84,
                        reason=f"Extracted Survey Number '{ext_survey}' differs from linked Land Record '{record.survey_number}'.",
                        supporting_references=[
                            {
                                "document_id": document.id,
                                "page": fmap["survey_number"].source_page if "survey_number" in fmap else None,
                                "land_record_id": record.id,
                            }
                        ],
                        ocr_confidence=ocr_conf,
                        recommended_action="Verify survey & subdivision number against official taluk register.",
                    )
                )

            ext_owner = val("owner_name")
            if ext_owner and ext_owner.lower() not in record.ownership_summary.lower():
                indicators.append(
                    DocumentRiskIndicator(
                        document_id=document.id,
                        risk_category="owner_name_inconsistency",
                        severity="medium",
                        risk_score=0.58,
                        reason=f"Extracted Owner '{ext_owner}' does not match Land Record ownership summary '{record.ownership_summary}'.",
                        supporting_references=[
                            {
                                "document_id": document.id,
                                "page": fmap["owner_name"].source_page if "owner_name" in fmap else None,
                                "land_record_id": record.id,
                            }
                        ],
                        ocr_confidence=ocr_conf,
                        recommended_action="Confirm whether a historical transfer/mutation explains the name difference.",
                    )
                )

            ext_acres = _parse_acres(val("land_extent"))
            if ext_acres is not None and abs(ext_acres - record.extent_acres) > max(
                0.15, record.extent_acres * 0.05
            ):
                indicators.append(
                    DocumentRiskIndicator(
                        document_id=document.id,
                        risk_category="land_extent_mismatch",
                        severity="high",
                        risk_score=0.76,
                        reason=f"Extracted extent (~{ext_acres:.2f} acres) differs from Land Record extent ({record.extent_acres:.2f} acres).",
                        supporting_references=[
                            {
                                "document_id": document.id,
                                "page": fmap["land_extent"].source_page if "land_extent" in fmap else None,
                                "land_record_id": record.id,
                            }
                        ],
                        ocr_confidence=ocr_conf,
                        recommended_action="Check subdivision split history or unit conversion (acres vs hectares/cents).",
                    )
                )

    for ind in indicators:
        db.add(ind)
    db.flush()
    return indicators
