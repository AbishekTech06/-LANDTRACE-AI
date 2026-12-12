from typing import Dict

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import utc_now
from app.models.document_intelligence import (
    DocumentOcrPage,
    DocumentProcessingJob,
    ExtractedLandField,
)
from app.models.land import LandDocument
from app.models.user import User
from app.services.classification_service import classify_land_document
from app.services.dashboard_service import record_audit
from app.services.document_storage_service import get_storage_backend
from app.services.duplicate_detection_service import detect_duplicates_for_document
from app.services.land_entity_extraction_service import extract_land_entities
from app.services.ocr_service import run_ocr_on_document
from app.services.risk_analysis_service import analyze_document_risks
from app.services.text_extraction_service import prepare_pages_for_extraction


def process_document_pipeline(
    db: Session,
    *,
    document: LandDocument,
    actor: User,
    settings: Settings,
    preferred_engine: str = "auto",
) -> DocumentProcessingJob:
    """Run full Phase 04 pipeline: Storage Read -> OpenCV/OCR -> Extraction -> Classification -> Duplicates -> Risk."""
    if not document.storage_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document does not have stored binary content available for OCR processing.",
        )

    storage = get_storage_backend(settings)
    binary_content = storage.read_bytes(document.storage_key)

    job = DocumentProcessingJob(
        document_id=document.id,
        status="processing",
        ocr_engine=preferred_engine,
        started_at=utc_now(),
    )
    document.processing_status = "processing"
    db.add(job)
    db.commit()
    db.refresh(job)

    ocr_result = run_ocr_on_document(
        binary_content=binary_content,
        mime_type=document.mime_type,
        preferred_engine=preferred_engine,
        settings=settings,
    )

    if ocr_result.status != "completed":
        job.status = ocr_result.status
        job.ocr_engine = ocr_result.engine_used
        job.preprocessing_applied = ocr_result.preprocessing_applied
        job.dependency_warning = ocr_result.dependency_warning
        job.error_message = ocr_result.error_message
        job.completed_at = utc_now()
        document.processing_status = ocr_result.status
        db.add(job)
        db.add(document)
        db.commit()
        db.refresh(job)
        return job

    # Replace previous OCR pages and extracted fields for clean reprocessing
    db.execute(delete(DocumentOcrPage).where(DocumentOcrPage.document_id == document.id))
    db.execute(delete(ExtractedLandField).where(ExtractedLandField.document_id == document.id))

    for page in ocr_result.pages:
        db.add(
            DocumentOcrPage(
                document_id=document.id,
                page_number=page.page_number,
                ocr_engine=page.ocr_engine,
                raw_text=page.raw_text,
                confidence=page.confidence,
                detected_language=page.detected_language,
                low_confidence_flag=page.low_confidence_flag,
                preprocessing_metrics=page.preprocessing_metrics,
            )
        )

    prepared_pages = prepare_pages_for_extraction(
        [(p.page_number, p.raw_text, p.confidence) for p in ocr_result.pages]
    )
    entities = extract_land_entities(prepared_pages)

    summary_json: Dict[str, str] = {}
    for entity in entities:
        db.add(
            ExtractedLandField(
                document_id=document.id,
                field_key=entity.field_key,
                field_label=entity.field_label,
                normalized_value=entity.normalized_value,
                original_ocr_value=entity.original_ocr_value,
                confidence=entity.confidence,
                is_low_confidence=entity.is_low_confidence,
                source_page=entity.source_page,
                text_evidence=entity.text_evidence,
                manually_corrected=False,
            )
        )
        if entity.normalized_value is not None:
            summary_json[entity.field_key] = entity.normalized_value

    classification = classify_land_document(ocr_result.full_text)

    document.raw_ocr_text = ocr_result.full_text
    document.ocr_confidence = ocr_result.average_confidence
    document.detected_languages = ocr_result.detected_languages
    document.predicted_document_type = classification.predicted_type
    document.document_type = classification.predicted_type
    document.classification_confidence = classification.confidence
    document.classification_explanation = classification.explanation
    document.extracted_fields = summary_json
    document.processing_status = "completed"
    db.add(document)
    db.flush()

    duplicate_matches = detect_duplicates_for_document(
        db, source_doc=document, settings=settings
    )
    analyze_document_risks(db, document=document, duplicate_matches=duplicate_matches)

    job.status = "completed"
    job.ocr_engine = ocr_result.engine_used
    job.pages_processed = len(ocr_result.pages)
    job.preprocessing_applied = ocr_result.preprocessing_applied
    job.dependency_warning = ocr_result.dependency_warning
    job.completed_at = utc_now()

    record_audit(
        db,
        actor=actor,
        action="DOCUMENT_AI_PROCESSED",
        target_type="land_document",
        target_id=str(document.id),
        details={
            "engine": ocr_result.engine_used,
            "pages": len(ocr_result.pages),
            "predicted_type": classification.predicted_type,
            "ocr_confidence": ocr_result.average_confidence,
        },
    )
    db.commit()
    db.refresh(job)
    return job
