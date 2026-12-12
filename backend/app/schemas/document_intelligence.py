from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class DocumentIntelligenceSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    land_record_id: Optional[int] = None
    uploaded_by_id: int
    document_type: str
    original_filename: Optional[str] = None
    file_name: str
    mime_type: str
    file_size_bytes: int
    document_hash: str
    storage_backend: str
    processing_status: str
    predicted_document_type: Optional[str] = None
    classification_confidence: Optional[float] = None
    classification_explanation: Optional[str] = None
    ocr_confidence: Optional[float] = None
    detected_languages: List[str] = Field(default_factory=list)
    review_status: str
    uploaded_at: datetime
    updated_at: datetime


class ProcessingJobRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    document_id: int
    status: str
    ocr_engine: str
    pages_processed: int
    preprocessing_applied: List[str] = Field(default_factory=list)
    dependency_warning: Optional[str] = None
    error_message: Optional[str] = None
    started_at: datetime
    completed_at: Optional[datetime] = None


class OcrPageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    page_number: int
    ocr_engine: str
    raw_text: str
    confidence: float
    detected_language: str
    low_confidence_flag: bool
    preprocessing_metrics: Dict[str, Any] = Field(default_factory=dict)


class ExtractedFieldRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    field_key: str
    field_label: str
    normalized_value: Optional[str] = None
    original_ocr_value: Optional[str] = None
    corrected_value: Optional[str] = None
    confidence: float
    is_low_confidence: bool
    source_page: Optional[int] = None
    text_evidence: Optional[str] = None
    manually_corrected: bool
    updated_at: datetime


class DuplicateMatchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_document_id: int
    matched_document_id: int
    matched_filename: Optional[str] = None
    match_category: str
    similarity_score: float
    match_reasons: List[str] = Field(default_factory=list)
    review_status: str
    reviewed_by_id: Optional[int] = None
    created_at: datetime


class RiskIndicatorRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    document_id: int
    risk_category: str
    severity: str
    risk_score: float
    reason: str
    supporting_references: List[Dict[str, Any]] = Field(default_factory=list)
    ocr_confidence: float
    recommended_action: str
    created_at: datetime


class ReviewHistoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    document_id: int
    reviewer_email: str
    reviewer_role: str
    action: str
    field_corrections: Dict[str, Any] = Field(default_factory=dict)
    comments: Optional[str] = None
    previous_review_status: str
    new_review_status: str
    created_at: datetime


class ProcessDocumentRequest(BaseModel):
    preferred_engine: Literal["auto", "tesseract", "rapidocr"] = "auto"


class ExtractedDataBundle(BaseModel):
    document: DocumentIntelligenceSummary
    raw_ocr_text: Optional[str] = None
    pages: List[OcrPageRead]
    fields: List[ExtractedFieldRead]
    duplicates: List[DuplicateMatchRead]
    latest_job: Optional[ProcessingJobRead] = None


class CompareDocumentsRequest(BaseModel):
    document_ids: List[int] = Field(..., min_length=2, max_length=6)


class DocumentComparisonRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    document_ids: List[int]
    field_matrix: List[Dict[str, Any]]
    summary: Dict[str, Any]
    created_at: datetime


class RiskAnalysisBundle(BaseModel):
    document_id: int
    ocr_confidence: float
    overall_risk_score: float
    official_review_status: str
    disclaimer: str
    indicators: List[RiskIndicatorRead]


class DocumentReviewRequest(BaseModel):
    action: Literal[
        "save_corrections",
        "submit_for_verification",
        "verify",
        "request_correction",
        "reject",
    ]
    field_corrections: Dict[str, str] = Field(default_factory=dict)
    corrected_document_type: Optional[str] = Field(default=None, max_length=64)
    comments: Optional[str] = Field(default=None, max_length=1500)


class DuplicateReviewRequest(BaseModel):
    review_status: Literal["confirmed_duplicate", "dismissed"]


class UploadBatchResponse(BaseModel):
    uploaded: List[DocumentIntelligenceSummary]
    jobs: List[ProcessingJobRead]
