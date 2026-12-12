import re
from typing import Any, Dict, List

from shapely import wkt as shapely_wkt
from shapely.geometry import Point
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.document_intelligence import ExtractedLandField
from app.models.gis_intelligence import DocumentParcelMatch
from app.models.land import LandDocument, LandRecord


def _norm(val: str | None) -> str:
    return re.sub(r"\s+", " ", (val or "")).strip().lower()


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


def match_document_to_parcels(
    db: Session,
    *,
    document: LandDocument,
    candidate_parcels: List[LandRecord],
    persist: bool = True,
) -> Dict[str, Any]:
    """Match Phase 04 extracted fields against accessible GIS parcels; preserves ambiguity if 2+ match."""
    fields = db.scalars(
        select(ExtractedLandField).where(ExtractedLandField.document_id == document.id)
    ).all()
    fmap: Dict[str, str] = {}
    for f in fields:
        val = f.corrected_value or f.normalized_value
        if val:
            fmap[f.field_key] = val.strip()

    # Fallback to Phase 03 summary JSON if ExtractedLandField rows aren't populated
    if not fmap and isinstance(document.extracted_fields, dict):
        for k, v in document.extracted_fields.items():
            if v is not None:
                fmap[str(k)] = str(v)

    doc_survey = _norm(fmap.get("survey_number"))
    doc_subdiv = _norm(fmap.get("subdivision_number"))
    doc_village = _norm(fmap.get("village"))
    doc_taluk = _norm(fmap.get("taluk"))
    doc_district = _norm(fmap.get("district"))
    doc_acres = _parse_acres(fmap.get("land_extent") or fmap.get("declared_area_acres"))

    missing_doc_fields = [
        k
        for k in ("survey_number", "subdivision_number", "village", "taluk", "district", "land_extent")
        if k not in fmap
    ]

    if persist:
        db.execute(
            delete(DocumentParcelMatch).where(DocumentParcelMatch.document_id == document.id)
        )

    scored_candidates: List[Dict[str, Any]] = []
    for parcel in candidate_parcels:
        score = 0.0
        matched_fields: List[str] = []
        conflicts: List[Dict[str, str]] = []

        p_survey = _norm(parcel.survey_number)
        p_base_survey = p_survey.split("/")[0]
        p_subdiv = _norm(parcel.subdivision_number)

        if doc_survey:
            if doc_survey == p_survey:
                score += 0.48
                matched_fields.append("survey_number")
            elif doc_survey == p_base_survey or doc_survey in p_survey or p_survey in doc_survey:
                score += 0.30
                matched_fields.append("survey_number (base)")
            else:
                conflicts.append(
                    {
                        "field": "survey_number",
                        "document_value": fmap.get("survey_number", ""),
                        "parcel_value": parcel.survey_number,
                    }
                )

        if doc_subdiv and p_subdiv:
            if doc_subdiv == p_subdiv:
                score += 0.12
                matched_fields.append("subdivision_number")
            else:
                conflicts.append(
                    {
                        "field": "subdivision_number",
                        "document_value": fmap.get("subdivision_number", ""),
                        "parcel_value": parcel.subdivision_number or "",
                    }
                )

        if doc_district:
            if doc_district == _norm(parcel.district):
                score += 0.16
                matched_fields.append("district")
            else:
                conflicts.append(
                    {
                        "field": "district",
                        "document_value": fmap.get("district", ""),
                        "parcel_value": parcel.district,
                    }
                )

        if doc_taluk:
            if doc_taluk == _norm(parcel.taluk):
                score += 0.10
                matched_fields.append("taluk")
            else:
                conflicts.append(
                    {
                        "field": "taluk",
                        "document_value": fmap.get("taluk", ""),
                        "parcel_value": parcel.taluk,
                    }
                )

        if doc_village:
            if doc_village == _norm(parcel.village):
                score += 0.14
                matched_fields.append("village")
            else:
                conflicts.append(
                    {
                        "field": "village",
                        "document_value": fmap.get("village", ""),
                        "parcel_value": parcel.village,
                    }
                )

        if doc_acres is not None:
            if abs(doc_acres - parcel.extent_acres) <= max(0.15, parcel.extent_acres * 0.08):
                score += 0.10
                matched_fields.append("land_extent")
            else:
                conflicts.append(
                    {
                        "field": "land_extent",
                        "document_value": f"{doc_acres:.2f} ac",
                        "parcel_value": f"{parcel.extent_acres:.2f} ac",
                    }
                )

        # Optional coordinate match if coordinates appear in raw OCR text
        if document.raw_ocr_text:
            coord_m = re.search(
                r"(-?\d{1,2}\.\d{3,6})\s*,\s*(-?\d{1,3}\.\d{3,6})", document.raw_ocr_text
            )
            if coord_m:
                lat_val, lng_val = float(coord_m.group(1)), float(coord_m.group(2))
                try:
                    p_geom = shapely_wkt.loads(parcel.geometry)
                    if p_geom.contains(Point(lng_val, lat_val)) or p_geom.buffer(0.01).contains(
                        Point(lng_val, lat_val)
                    ):
                        score += 0.15
                        matched_fields.append("coordinates")
                except Exception:
                    pass

        confidence = round(min(1.0, score), 3)
        if confidence >= 0.35 or parcel.id == document.land_record_id:
            scored_candidates.append(
                {
                    "parcel": parcel,
                    "confidence": confidence,
                    "matched_fields": matched_fields,
                    "conflicts": conflicts,
                }
            )

    scored_candidates.sort(key=lambda c: c["confidence"], reverse=True)
    top_candidates = scored_candidates[:5]

    # Ambiguity check: 2+ strong candidates within 0.18 confidence of the top match
    is_ambiguous = False
    if len(top_candidates) >= 2:
        top_score = top_candidates[0]["confidence"]
        second_score = top_candidates[1]["confidence"]
        if second_score >= 0.40 and (top_score - second_score) <= 0.18:
            is_ambiguous = True

    persisted_rows: List[Dict[str, Any]] = []
    for idx, cand in enumerate(top_candidates):
        parcel = cand["parcel"]
        if is_ambiguous:
            m_status = "ambiguous_candidate"
        elif cand["conflicts"]:
            m_status = "conflict"
        elif cand["confidence"] >= 0.60:
            m_status = "matched"
        else:
            m_status = "ambiguous_candidate"

        if persist:
            row = DocumentParcelMatch(
                document_id=document.id,
                land_record_id=parcel.id,
                match_confidence=cand["confidence"],
                match_status=m_status,
                is_ambiguous=is_ambiguous,
                matched_fields=cand["matched_fields"],
                conflicting_fields=cand["conflicts"],
                missing_fields=missing_doc_fields,
            )
            db.add(row)
            db.flush()

        persisted_rows.append(
            {
                "land_record_id": parcel.id,
                "survey_number": parcel.survey_number,
                "title": parcel.title,
                "village": parcel.village,
                "district": parcel.district,
                "state": parcel.state,
                "extent_acres": parcel.extent_acres,
                "is_synthetic_demo": parcel.is_synthetic_demo,
                "match_confidence": cand["confidence"],
                "match_status": m_status,
                "is_ambiguous": is_ambiguous,
                "matched_fields": cand["matched_fields"],
                "conflicting_fields": cand["conflicts"],
                "missing_fields": missing_doc_fields,
                "selected": (not is_ambiguous and idx == 0 and m_status in {"matched", "conflict"}),
            }
        )

    if persist:
        db.commit()

    return {
        "document_id": document.id,
        "document_filename": document.original_filename or document.file_name,
        "extracted_summary": fmap,
        "missing_fields": missing_doc_fields,
        "is_ambiguous": is_ambiguous,
        "selection_policy": (
            "Multiple parcels matched with comparable confidence; human selection required (never auto-selected)."
            if is_ambiguous
            else "Single best candidate or unmatched."
        ),
        "candidates": persisted_rows,
    }
