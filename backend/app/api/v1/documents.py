from typing import Any, Dict, List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit_guard
from app.db.session import get_db
from app.models.document_intelligence import (
    DocumentOcrPage,
    DocumentProcessingJob,
    DocumentReviewHistory,
    DocumentRiskIndicator,
    DuplicateMatch,
    ExtractedLandField,
)
from app.models.land import LandDocument, LandRecord
from app.models.user import User, UserRole
from app.schemas.dashboards import PaginatedResponse
from app.schemas.document_intelligence import (
    CompareDocumentsRequest,
    DocumentComparisonRead,
    DocumentIntelligenceSummary,
    DocumentReviewRequest,
    DuplicateMatchRead,
    DuplicateReviewRequest,
    ExtractedDataBundle,
    ExtractedFieldRead,
    OcrPageRead,
    ProcessDocumentRequest,
    ProcessingJobRead,
    ReviewHistoryRead,
    RiskAnalysisBundle,
    RiskIndicatorRead,
    UploadBatchResponse,
)
from app.services.dashboard_service import record_audit
from app.services.document_comparison_service import compare_documents
from app.services.document_processing_service import process_document_pipeline
from app.services.document_storage_service import (
    build_storage_key,
    get_storage_backend,
    read_upload_with_limit,
    validate_and_inspect_upload,
)
from app.services.duplicate_detection_service import detect_duplicates_for_document
from app.services.ocr_service import get_ocr_capabilities
from app.services.risk_analysis_service import analyze_document_risks
from app.services.verification_report_service import build_verification_report

router = APIRouter()


def _assert_document_access(document: LandDocument | None, current_user: User) -> LandDocument:
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Document not found."
        )
    if (
        current_user.role == UserRole.CITIZEN.value
        and document.uploaded_by_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another citizen's document.",
        )
    return document


@router.get("/capabilities", summary="Inspect active OCR engines and storage configuration")
def get_capabilities(
    _user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    return {
        "storage_backend": settings.storage_backend,
        "max_upload_size_bytes": settings.max_upload_size_bytes,
        "allowed_formats": ["pdf", "jpg", "jpeg", "png", "tiff"],
        "ocr": get_ocr_capabilities(settings),
    }


@router.post(
    "/upload",
    response_model=UploadBatchResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Securely upload one or multiple land documents with binary storage and SHA-256 verification",
    dependencies=[Depends(rate_limit_guard("upload", 25))],
)
async def upload_documents(
    files: List[UploadFile] = File(...),
    land_record_id: Optional[int] = Form(default=None),
    auto_process: bool = Form(default=False),
    preferred_engine: str = Form(default="auto"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> UploadBatchResponse:
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="At least one file must be uploaded."
        )

    if land_record_id is not None:
        record = db.get(LandRecord, land_record_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Linked land record not found."
            )
        if (
            current_user.role == UserRole.CITIZEN.value
            and record.owner_id != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot attach documents to another citizen's land record.",
            )

    storage = get_storage_backend(settings)
    uploaded_docs: List[LandDocument] = []
    saved_storage_keys: List[str] = []
    jobs: List[ProcessingJobRead] = []

    try:
        for upload in files:
            content = await read_upload_with_limit(upload, settings.max_upload_size_bytes)
            validated = validate_and_inspect_upload(
                filename=upload.filename or "document",
                content=content,
                max_size_bytes=settings.max_upload_size_bytes,
            )
            storage_key = build_storage_key(current_user.id, validated.safe_extension)
            stored_key = storage.save_bytes(storage_key, validated.content)
            saved_storage_keys.append(stored_key)

            doc = LandDocument(
                land_record_id=land_record_id,
                uploaded_by_id=current_user.id,
                document_type="unclassified",
                file_name=validated.original_filename,
                original_filename=validated.original_filename,
                mime_type=validated.mime_type,
                file_size_bytes=validated.size_bytes,
                document_hash=validated.sha256_hex,
                storage_backend=storage.backend_name,
                storage_key=stored_key,
                processing_status="uploaded",
                review_status="unreviewed",
            )
            db.add(doc)
            db.flush()

            record_audit(
                db,
                actor=current_user,
                action="BINARY_DOCUMENT_UPLOADED",
                target_type="land_document",
                target_id=str(doc.id),
                details={
                    "filename": validated.original_filename,
                    "mime_type": validated.mime_type,
                    "size_bytes": validated.size_bytes,
                    "sha256": validated.sha256_hex,
                },
            )
            uploaded_docs.append(doc)

        db.commit()
    except Exception:
        db.rollback()
        for key in saved_storage_keys:
            try:
                storage.delete(key)
            except Exception:
                pass
        raise
    for doc in uploaded_docs:
        db.refresh(doc)
        if auto_process:
            engine_choice = (
                preferred_engine
                if preferred_engine in {"auto", "tesseract", "rapidocr"}
                else "auto"
            )
            job = process_document_pipeline(
                db,
                document=doc,
                actor=current_user,
                settings=settings,
                preferred_engine=engine_choice,
            )
            jobs.append(ProcessingJobRead.model_validate(job))
            db.refresh(doc)

    return UploadBatchResponse(
        uploaded=[DocumentIntelligenceSummary.model_validate(d) for d in uploaded_docs],
        jobs=jobs,
    )


@router.get(
    "",
    response_model=PaginatedResponse[DocumentIntelligenceSummary],
    summary="List documents scoped by role and ownership",
)
def list_documents(
    q: Optional[str] = Query(default=None, max_length=120),
    processing_status: Optional[str] = Query(default=None, max_length=32),
    document_type: Optional[str] = Query(default=None, max_length=64),
    review_status: Optional[str] = Query(default=None, max_length=32),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[DocumentIntelligenceSummary]:
    stmt = select(LandDocument)
    if current_user.role == UserRole.CITIZEN.value:
        stmt = stmt.where(LandDocument.uploaded_by_id == current_user.id)

    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                LandDocument.file_name.ilike(like),
                LandDocument.original_filename.ilike(like),
                LandDocument.document_hash.ilike(like),
            )
        )
    if processing_status:
        stmt = stmt.where(LandDocument.processing_status == processing_status)
    if document_type:
        stmt = stmt.where(
            or_(
                LandDocument.predicted_document_type == document_type,
                LandDocument.document_type == document_type,
            )
        )
    if review_status:
        stmt = stmt.where(LandDocument.review_status == review_status)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.order_by(LandDocument.uploaded_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[DocumentIntelligenceSummary](
        items=[DocumentIntelligenceSummary.model_validate(r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/compare",
    response_model=DocumentComparisonRead,
    summary="Compare two or more documents side by side",
)
def compare_selected_documents(
    payload: CompareDocumentsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentComparisonRead:
    unique_ids = list(dict.fromkeys(payload.document_ids))
    if len(unique_ids) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Select at least two distinct documents to compare.",
        )

    docs: List[LandDocument] = []
    for doc_id in unique_ids:
        doc = _assert_document_access(db.get(LandDocument, doc_id), current_user)
        docs.append(doc)

    result = compare_documents(db, actor=current_user, documents=docs)
    return DocumentComparisonRead.model_validate(result)


@router.post(
    "/duplicates/{match_id}/review",
    response_model=DuplicateMatchRead,
    summary="Review a detected duplicate match (Officer or Administrator only)",
)
def review_duplicate_match(
    match_id: int,
    payload: DuplicateReviewRequest,
    reviewer: User = Depends(require_roles(UserRole.REVENUE_OFFICER, UserRole.ADMINISTRATOR)),
    db: Session = Depends(get_db),
) -> DuplicateMatchRead:
    match = db.get(DuplicateMatch, match_id)
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Duplicate match not found.")
    match.review_status = payload.review_status
    match.reviewed_by_id = reviewer.id
    db.add(match)
    record_audit(
        db,
        actor=reviewer,
        action="DUPLICATE_MATCH_REVIEWED",
        target_type="duplicate_match",
        target_id=str(match.id),
        details={"review_status": payload.review_status},
    )
    db.commit()
    db.refresh(match)
    return DuplicateMatchRead.model_validate(match)


@router.get(
    "/{document_id}",
    summary="Get document intelligence detail and review history",
)
def get_document_detail(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    latest_job = db.scalar(
        select(DocumentProcessingJob)
        .where(DocumentProcessingJob.document_id == doc.id)
        .order_by(DocumentProcessingJob.id.desc())
    )
    reviews = db.scalars(
        select(DocumentReviewHistory)
        .where(DocumentReviewHistory.document_id == doc.id)
        .order_by(DocumentReviewHistory.created_at.desc())
    ).all()
    return {
        "document": DocumentIntelligenceSummary.model_validate(doc),
        "latest_job": ProcessingJobRead.model_validate(latest_job) if latest_job else None,
        "review_history": [ReviewHistoryRead.model_validate(r) for r in reviews],
    }


@router.get("/{document_id}/preview", summary="Securely stream original binary document preview")
def preview_document_binary(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Response:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    if not doc.storage_key:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No stored binary file exists for this legacy metadata record.",
        )
    storage = get_storage_backend(settings)
    data = storage.read_bytes(doc.storage_key)
    safe_name = (doc.original_filename or doc.file_name).replace('"', "")
    return Response(
        content=data,
        media_type=doc.mime_type,
        headers={
            "Content-Disposition": f'inline; filename="{safe_name}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("/{document_id}/download", summary="Download original binary land document as attachment")
def download_document_binary(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Response:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    if not doc.storage_key:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No stored binary file exists for this document record.",
        )
    storage = get_storage_backend(settings)
    data = storage.read_bytes(doc.storage_key)
    safe_name = (doc.original_filename or doc.file_name).replace('"', "")
    record_audit(
        db,
        actor=current_user,
        action="DOCUMENT_DOWNLOADED",
        target_type="land_document",
        target_id=str(doc.id),
        details={"filename": safe_name},
    )
    db.commit()
    return Response(
        content=data,
        media_type=doc.mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{document_id}", summary="Delete an authorized document and its stored binary object")
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    if (
        current_user.role != UserRole.ADMINISTRATOR.value
        and doc.uploaded_by_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the uploading user or an Administrator can delete this document.",
        )
    storage_key = doc.storage_key
    doc_name = doc.original_filename or doc.file_name
    record_audit(
        db,
        actor=current_user,
        action="DOCUMENT_DELETED",
        target_type="land_document",
        target_id=str(doc.id),
        details={"filename": doc_name, "sha256": doc.document_hash},
    )
    db.delete(doc)
    db.commit()
    if storage_key:
        try:
            get_storage_backend(settings).delete(storage_key)
        except Exception:
            pass
    return {"deleted_id": document_id, "filename": doc_name}


@router.get(
    "/{document_id}/processing-status",
    response_model=ProcessingJobRead,
    summary="Get latest OCR and AI processing job status",
)
def get_processing_status(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProcessingJobRead:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    job = db.scalar(
        select(DocumentProcessingJob)
        .where(DocumentProcessingJob.document_id == doc.id)
        .order_by(DocumentProcessingJob.id.desc())
    )
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No processing job has been executed for this document yet.",
        )
    return ProcessingJobRead.model_validate(job)


@router.post(
    "/{document_id}/process",
    response_model=ProcessingJobRead,
    summary="Run OpenCV preprocessing, OCR, entity extraction, classification, duplicate and risk pipeline",
)
def process_document(
    document_id: int,
    payload: ProcessDocumentRequest = ProcessDocumentRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ProcessingJobRead:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    job = process_document_pipeline(
        db,
        document=doc,
        actor=current_user,
        settings=settings,
        preferred_engine=payload.preferred_engine,
    )
    return ProcessingJobRead.model_validate(job)


@router.get(
    "/{document_id}/extracted-data",
    response_model=ExtractedDataBundle,
    summary="Retrieve page-wise OCR results, extracted land fields, and duplicate matches",
)
def get_extracted_data(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExtractedDataBundle:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    pages = db.scalars(
        select(DocumentOcrPage)
        .where(DocumentOcrPage.document_id == doc.id)
        .order_by(DocumentOcrPage.page_number.asc())
    ).all()
    fields = db.scalars(
        select(ExtractedLandField)
        .where(ExtractedLandField.document_id == doc.id)
        .order_by(ExtractedLandField.id.asc())
    ).all()
    duplicates = db.scalars(
        select(DuplicateMatch).where(DuplicateMatch.source_document_id == doc.id)
    ).all()
    dup_items: List[DuplicateMatchRead] = []
    for d in duplicates:
        item = DuplicateMatchRead.model_validate(d)
        matched_doc = db.get(LandDocument, d.matched_document_id)
        if matched_doc and (
            current_user.role != UserRole.CITIZEN.value
            or matched_doc.uploaded_by_id == current_user.id
        ):
            item.matched_filename = matched_doc.original_filename or matched_doc.file_name
        dup_items.append(item)
    latest_job = db.scalar(
        select(DocumentProcessingJob)
        .where(DocumentProcessingJob.document_id == doc.id)
        .order_by(DocumentProcessingJob.id.desc())
    )
    return ExtractedDataBundle(
        document=DocumentIntelligenceSummary.model_validate(doc),
        raw_ocr_text=doc.raw_ocr_text,
        pages=[OcrPageRead.model_validate(p) for p in pages],
        fields=[ExtractedFieldRead.model_validate(f) for f in fields],
        duplicates=dup_items,
        latest_job=ProcessingJobRead.model_validate(latest_job) if latest_job else None,
    )


@router.get(
    "/{document_id}/duplicates",
    response_model=List[DuplicateMatchRead],
    summary="List duplicate and near-duplicate matches for a document",
)
def list_document_duplicates(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[DuplicateMatchRead]:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    rows = db.scalars(
        select(DuplicateMatch)
        .where(DuplicateMatch.source_document_id == doc.id)
        .order_by(DuplicateMatch.similarity_score.desc())
    ).all()
    out: List[DuplicateMatchRead] = []
    for r in rows:
        item = DuplicateMatchRead.model_validate(r)
        matched_doc = db.get(LandDocument, r.matched_document_id)
        if matched_doc and (
            current_user.role != UserRole.CITIZEN.value
            or matched_doc.uploaded_by_id == current_user.id
        ):
            item.matched_filename = matched_doc.original_filename or matched_doc.file_name
        out.append(item)
    return out


@router.get(
    "/{document_id}/risk-analysis",
    response_model=RiskAnalysisBundle,
    summary="Get explainable risk indicators for a processed document",
)
def get_risk_analysis(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RiskAnalysisBundle:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    indicators = db.scalars(
        select(DocumentRiskIndicator)
        .where(DocumentRiskIndicator.document_id == doc.id)
        .order_by(DocumentRiskIndicator.risk_score.desc())
    ).all()
    overall = round(max((i.risk_score for i in indicators), default=0.08), 3)
    return RiskAnalysisBundle(
        document_id=doc.id,
        ocr_confidence=float(doc.ocr_confidence or 0.0),
        overall_risk_score=overall,
        official_review_status=doc.review_status,
        disclaimer=(
            "Risk scores and indicators are advisory signals for human review. "
            "They are NOT legal proof of fraud and do NOT establish land ownership."
        ),
        indicators=[RiskIndicatorRead.model_validate(i) for i in indicators],
    )


@router.post(
    "/{document_id}/review",
    summary="Apply manual OCR corrections, submit for verification, or record officer review decision",
)
def review_document(
    document_id: int,
    payload: DocumentReviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)

    privileged_actions = {"verify", "request_correction", "reject"}
    if payload.action in privileged_actions and current_user.role not in {
        UserRole.REVENUE_OFFICER.value,
        UserRole.ADMINISTRATOR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only authorized Revenue Officers or Administrators can perform official verification decisions.",
        )

    previous_status = doc.review_status
    if payload.action == "save_corrections":
        new_status = previous_status
    elif payload.action == "submit_for_verification":
        new_status = "submitted_for_verification"
    elif payload.action == "verify":
        new_status = "verified"
    elif payload.action == "request_correction":
        new_status = "correction_requested"
    else:
        new_status = "rejected"

    # Apply manual field corrections
    applied_corrections: Dict[str, str] = {}
    if payload.field_corrections:
        field_rows = db.scalars(
            select(ExtractedLandField).where(ExtractedLandField.document_id == doc.id)
        ).all()
        by_key = {f.field_key: f for f in field_rows}
        summary = dict(doc.extracted_fields or {})
        for key, new_val in payload.field_corrections.items():
            cleaned = new_val.strip()
            if key in by_key:
                row = by_key[key]
                row.corrected_value = cleaned or None
                row.manually_corrected = True
                row.is_low_confidence = False
                db.add(row)
            else:
                new_row = ExtractedLandField(
                    document_id=doc.id,
                    field_key=key,
                    field_label=key.replace("_", " ").title(),
                    normalized_value=cleaned or None,
                    original_ocr_value=None,
                    corrected_value=cleaned or None,
                    confidence=1.0,
                    is_low_confidence=False,
                    manually_corrected=True,
                )
                db.add(new_row)
            summary[key] = cleaned
            applied_corrections[key] = cleaned
        doc.extracted_fields = summary

    if payload.corrected_document_type:
        doc.predicted_document_type = payload.corrected_document_type
        doc.document_type = payload.corrected_document_type
        applied_corrections["document_type"] = payload.corrected_document_type

    doc.review_status = new_status
    db.add(doc)
    db.flush()

    # Re-evaluate duplicates and risks when field corrections were supplied
    if applied_corrections:
        dups = detect_duplicates_for_document(db, source_doc=doc, settings=settings)
        analyze_document_risks(db, document=doc, duplicate_matches=dups)

    review_entry = DocumentReviewHistory(
        document_id=doc.id,
        reviewer_id=current_user.id,
        reviewer_email=current_user.email,
        reviewer_role=current_user.role,
        action=payload.action,
        field_corrections=applied_corrections,
        comments=payload.comments,
        previous_review_status=previous_status,
        new_review_status=new_status,
    )
    db.add(review_entry)

    record_audit(
        db,
        actor=current_user,
        action=f"DOCUMENT_REVIEW_{payload.action.upper()}",
        target_type="land_document",
        target_id=str(doc.id),
        details={
            "previous_status": previous_status,
            "new_status": new_status,
            "corrected_fields": list(applied_corrections.keys()),
        },
    )
    db.commit()
    db.refresh(doc)
    db.refresh(review_entry)

    return {
        "document": DocumentIntelligenceSummary.model_validate(doc),
        "review_entry": ReviewHistoryRead.model_validate(review_entry),
    }


@router.get("/{document_id}/report", summary="Generate explainable AI Verification Report")
def get_verification_report(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    doc = _assert_document_access(db.get(LandDocument, document_id), current_user)
    return build_verification_report(db, doc)
