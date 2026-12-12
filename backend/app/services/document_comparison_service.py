import re
from difflib import SequenceMatcher
from typing import Any, Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document_intelligence import DocumentComparisonResult, ExtractedLandField
from app.models.land import LandDocument
from app.models.user import User

COMPARED_FIELDS = [
    ("owner_name", "Owner Name"),
    ("survey_number", "Survey Number"),
    ("subdivision_number", "Subdivision Number"),
    ("land_extent", "Land Extent"),
    ("village", "Village"),
    ("taluk", "Taluk"),
    ("district", "District"),
    ("document_date", "Document Date"),
    ("registration_reference", "Registration Reference"),
]


def _norm_val(val: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^A-Za-z0-9\u0B80-\u0BFF\u0900-\u097F.\-/ ]", "", val)).strip().lower()


def _extract_numeric_extent(val: str) -> float | None:
    m = re.search(r"([0-9]+(?:\.[0-9]+)?)", val)
    return float(m.group(1)) if m else None


def compare_documents(
    db: Session,
    *,
    actor: User,
    documents: List[LandDocument],
) -> DocumentComparisonResult:
    """Compare 2+ documents field-by-field with source page references and non-fraud framing."""
    fields_by_doc: Dict[int, Dict[str, ExtractedLandField]] = {}
    for doc in documents:
        rows = db.scalars(
            select(ExtractedLandField).where(ExtractedLandField.document_id == doc.id)
        ).all()
        fields_by_doc[doc.id] = {r.field_key: r for r in rows}

    field_matrix: List[Dict[str, Any]] = []
    exact_count = 0
    partial_count = 0
    conflict_count = 0
    missing_count = 0

    for key, label in COMPARED_FIELDS:
        entries: List[Dict[str, Any]] = []
        non_empty_norms: List[str] = []
        raw_values: List[str] = []

        for doc in documents:
            f = fields_by_doc.get(doc.id, {}).get(key)
            effective_val = None
            page_ref = None
            if f is not None:
                effective_val = f.corrected_value or f.normalized_value
                page_ref = f.source_page
            elif isinstance(doc.extracted_fields, dict) and key in doc.extracted_fields:
                effective_val = str(doc.extracted_fields[key])

            entries.append(
                {
                    "document_id": doc.id,
                    "file_name": doc.original_filename or doc.file_name,
                    "value": effective_val,
                    "source_page": page_ref,
                    "confidence": f.confidence if f else None,
                }
            )
            if effective_val:
                non_empty_norms.append(_norm_val(effective_val))
                raw_values.append(effective_val)

        if len(non_empty_norms) < 2:
            comparison_status = "missing_information"
            missing_count += 1
            explanation = "Field appears in fewer than two selected documents."
        elif len(set(non_empty_norms)) == 1:
            comparison_status = "exact_match"
            exact_count += 1
            explanation = "Normalized values match across all available documents."
        else:
            # Check partial match (fuzzy string overlap or numeric extent tolerance <= 5%)
            is_partial = False
            if key == "land_extent":
                nums = [_extract_numeric_extent(v) for v in raw_values]
                valid_nums = [n for n in nums if n is not None]
                if len(valid_nums) >= 2 and max(valid_nums) > 0:
                    if (max(valid_nums) - min(valid_nums)) / max(valid_nums) <= 0.05:
                        is_partial = True
            else:
                ratio = SequenceMatcher(None, non_empty_norms[0], non_empty_norms[1]).ratio()
                if ratio >= 0.72 or (
                    non_empty_norms[0] in non_empty_norms[1]
                    or non_empty_norms[1] in non_empty_norms[0]
                ):
                    is_partial = True

            if is_partial:
                comparison_status = "partial_match"
                partial_count += 1
                explanation = "Values show partial similarity or minor formatting variance; verify original pages."
            else:
                comparison_status = "conflict"
                conflict_count += 1
                explanation = "Conflicting values found across source documents. Requires human review (not automatic proof of fraud)."

        field_matrix.append(
            {
                "field_key": key,
                "field_label": label,
                "status": comparison_status,
                "explanation": explanation,
                "entries": entries,
            }
        )

    # Check possible duplicate pairs inside selection
    duplicate_pairs: List[Dict[str, Any]] = []
    for i in range(len(documents)):
        for j in range(i + 1, len(documents)):
            d1, d2 = documents[i], documents[j]
            if d1.document_hash == d2.document_hash:
                duplicate_pairs.append(
                    {
                        "document_a_id": d1.id,
                        "document_b_id": d2.id,
                        "reason": "Identical SHA-256 binary digest (exact duplicate file).",
                    }
                )

    summary = {
        "documents_compared": len(documents),
        "exact_matches": exact_count,
        "partial_matches": partial_count,
        "conflicts": conflict_count,
        "missing_information": missing_count,
        "possible_duplicate_pairs": duplicate_pairs,
        "disclaimer": (
            "Differences identified during multi-document comparison require authorized human review "
            "and do not automatically establish fraud or legal invalidity."
        ),
    }

    record = DocumentComparisonResult(
        created_by_id=actor.id,
        document_ids=[d.id for d in documents],
        field_matrix=field_matrix,
        summary=summary,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
