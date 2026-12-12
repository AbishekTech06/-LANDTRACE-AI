import re
from difflib import SequenceMatcher
from typing import Dict, List

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.document_intelligence import DuplicateMatch, ExtractedLandField
from app.models.land import LandDocument


def _normalize_text_blob(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip().lower()


def _field_map(db: Session, doc_id: int) -> Dict[str, str]:
    rows = db.scalars(
        select(ExtractedLandField).where(ExtractedLandField.document_id == doc_id)
    ).all()
    out: Dict[str, str] = {}
    for row in rows:
        val = row.corrected_value or row.normalized_value
        if val:
            out[row.field_key] = val.strip().lower()
    return out


def detect_duplicates_for_document(
    db: Session,
    *,
    source_doc: LandDocument,
    settings: Settings,
) -> List[DuplicateMatch]:
    """Compare source_doc against candidate documents using SHA-256, normalized text, and key entities."""
    # Clear prior unreviewed matches for source_doc before recomputing
    db.execute(
        delete(DuplicateMatch).where(
            DuplicateMatch.source_document_id == source_doc.id,
            DuplicateMatch.review_status == "pending_review",
        )
    )

    candidates = db.scalars(
        select(LandDocument).where(
            LandDocument.id != source_doc.id,
            LandDocument.uploaded_by_id == source_doc.uploaded_by_id,
        )
    ).all()

    src_fields = _field_map(db, source_doc.id)
    src_text = _normalize_text_blob(source_doc.raw_ocr_text or "")

    matches: List[DuplicateMatch] = []
    for cand in candidates:
        reasons: List[str] = []
        score = 0.0

        # 1. SHA-256 Exact Binary Match
        if source_doc.document_hash == cand.document_hash:
            exact = DuplicateMatch(
                source_document_id=source_doc.id,
                matched_document_id=cand.id,
                match_category="exact_duplicate",
                similarity_score=1.0,
                match_reasons=["Identical SHA-256 binary file digest."],
                review_status="pending_review",
            )
            db.add(exact)
            matches.append(exact)
            continue

        # 2. Normalized OCR Text Similarity
        cand_text = _normalize_text_blob(cand.raw_ocr_text or "")
        text_sim = 0.0
        if src_text and cand_text:
            text_sim = SequenceMatcher(None, src_text[:4000], cand_text[:4000]).ratio()
            if text_sim >= 0.55:
                reasons.append(f"Normalized OCR text similarity is {text_sim:.0%}.")

        # 3. Survey Number & Registration Reference Matching
        cand_fields = _field_map(db, cand.id)
        entity_bonus = 0.0
        if src_fields.get("survey_number") and src_fields.get("survey_number") == cand_fields.get(
            "survey_number"
        ):
            entity_bonus += 0.35
            reasons.append(f"Matching Survey Number ({src_fields['survey_number'].upper()}).")

        if src_fields.get("registration_reference") and src_fields.get(
            "registration_reference"
        ) == cand_fields.get("registration_reference"):
            entity_bonus += 0.40
            reasons.append(
                f"Matching Registration Reference ({src_fields['registration_reference'].upper()})."
            )

        if src_fields.get("patta_number") and src_fields.get("patta_number") == cand_fields.get(
            "patta_number"
        ):
            entity_bonus += 0.25
            reasons.append(f"Matching Patta Number ({src_fields['patta_number'].upper()}).")

        combined = round(min(0.98, max(text_sim, (text_sim * 0.65) + entity_bonus)), 3)

        if combined >= settings.duplicate_near_threshold:
            category = "near_duplicate"
        elif combined >= settings.duplicate_related_threshold:
            category = "potentially_related"
        else:
            continue

        if not reasons:
            reasons.append(f"Combined similarity score ({combined:.0%}) exceeded threshold.")

        match = DuplicateMatch(
            source_document_id=source_doc.id,
            matched_document_id=cand.id,
            match_category=category,
            similarity_score=combined,
            match_reasons=reasons,
            review_status="pending_review",
        )
        db.add(match)
        matches.append(match)

    db.flush()
    return matches
