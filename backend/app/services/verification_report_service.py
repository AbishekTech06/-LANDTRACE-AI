from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document_intelligence import (
    DocumentOcrPage,
    DocumentProcessingJob,
    DocumentReviewHistory,
    DocumentRiskIndicator,
    DuplicateMatch,
    ExtractedLandField,
)
from app.models.land import LandDocument


def build_verification_report(db: Session, document: LandDocument) -> Dict[str, Any]:
    """Assemble an explainable verification report clearly separating OCR, consistency, risks, and official status."""
    pages = list(
        db.scalars(
            select(DocumentOcrPage)
            .where(DocumentOcrPage.document_id == document.id)
            .order_by(DocumentOcrPage.page_number.asc())
        ).all()
    )
    fields = list(
        db.scalars(
            select(ExtractedLandField)
            .where(ExtractedLandField.document_id == document.id)
            .order_by(ExtractedLandField.id.asc())
        ).all()
    )
    risks = list(
        db.scalars(
            select(DocumentRiskIndicator)
            .where(DocumentRiskIndicator.document_id == document.id)
            .order_by(DocumentRiskIndicator.risk_score.desc())
        ).all()
    )
    duplicates = list(
        db.scalars(
            select(DuplicateMatch).where(DuplicateMatch.source_document_id == document.id)
        ).all()
    )
    reviews = list(
        db.scalars(
            select(DocumentReviewHistory)
            .where(DocumentReviewHistory.document_id == document.id)
            .order_by(DocumentReviewHistory.created_at.desc())
        ).all()
    )
    latest_job = db.scalar(
        select(DocumentProcessingJob)
        .where(DocumentProcessingJob.document_id == document.id)
        .order_by(DocumentProcessingJob.id.desc())
    )

    overall_risk_score = (
        round(max((r.risk_score for r in risks), default=0.08), 3)
    )

    return {
        "report_generated_at": datetime.now(timezone.utc).isoformat(),
        "document_metadata": {
            "id": document.id,
            "original_filename": document.original_filename or document.file_name,
            "mime_type": document.mime_type,
            "file_size_bytes": document.file_size_bytes,
            "sha256_hash": document.document_hash,
            "storage_backend": document.storage_backend,
            "land_record_id": document.land_record_id,
            "uploaded_at": document.uploaded_at.isoformat(),
        },
        "ocr_summary": {
            "processing_status": document.processing_status,
            "ocr_engine": latest_job.ocr_engine if latest_job else "unknown",
            "pages_processed": len(pages),
            "average_ocr_confidence": document.ocr_confidence or 0.0,
            "detected_languages": document.detected_languages,
            "low_confidence_pages": [p.page_number for p in pages if p.low_confidence_flag],
            "dependency_warning": latest_job.dependency_warning if latest_job else None,
        },
        "classification_summary": {
            "predicted_document_type": document.predicted_document_type or document.document_type,
            "confidence": document.classification_confidence or 0.0,
            "explanation": document.classification_explanation,
        },
        "extracted_fields": [
            {
                "field_key": f.field_key,
                "field_label": f.field_label,
                "effective_value": f.corrected_value or f.normalized_value,
                "original_ocr_value": f.original_ocr_value,
                "corrected_value": f.corrected_value,
                "manually_corrected": f.manually_corrected,
                "confidence": f.confidence,
                "is_low_confidence": f.is_low_confidence,
                "source_page": f.source_page,
                "text_evidence": f.text_evidence,
            }
            for f in fields
        ],
        "data_consistency": {
            "duplicate_matches_count": len(duplicates),
            "duplicate_matches": [
                {
                    "matched_document_id": d.matched_document_id,
                    "match_category": d.match_category,
                    "similarity_score": d.similarity_score,
                    "match_reasons": d.match_reasons,
                    "review_status": d.review_status,
                }
                for d in duplicates
            ],
        },
        "risk_indicators": {
            "overall_risk_score": overall_risk_score,
            "indicator_count": len(risks),
            "indicators": [
                {
                    "risk_category": r.risk_category,
                    "severity": r.severity,
                    "risk_score": r.risk_score,
                    "reason": r.reason,
                    "supporting_references": r.supporting_references,
                    "ocr_confidence": r.ocr_confidence,
                    "recommended_action": r.recommended_action,
                }
                for r in risks
            ],
        },
        "official_verification_status": {
            "review_status": document.review_status,
            "ai_determination_disclaimer": (
                "AI OCR confidence, classification, duplicate indicators, and risk scores are advisory decision-support signals only. "
                "They do NOT constitute legal proof of fraud or conclusive verification of land ownership."
            ),
            "review_history": [
                {
                    "reviewer_email": rev.reviewer_email,
                    "reviewer_role": rev.reviewer_role,
                    "action": rev.action,
                    "comments": rev.comments,
                    "field_corrections": rev.field_corrections,
                    "new_review_status": rev.new_review_status,
                    "created_at": rev.created_at.isoformat(),
                }
                for rev in reviews
            ],
        },
    }
