from datetime import datetime
from typing import Any, Dict, Generic, List, Literal, Optional, TypeVar

from pydantic import BaseModel, ConfigDict, Field, field_validator
from shapely import wkt as shapely_wkt
from shapely.errors import ShapelyError

from app.models.user import UserRole, VerificationStatus
from app.schemas.user import UserRead

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int


class LandDocumentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    land_record_id: int
    uploaded_by_id: int
    document_type: str
    file_name: str
    file_size_bytes: int
    document_hash: str
    extracted_fields: Dict[str, Any]
    comparison_status: str
    uploaded_at: datetime


class LandDocumentCreate(BaseModel):
    document_type: Literal[
        "sale_deed", "rtc_pahani", "survey_sketch", "mutation_extract", "tax_receipt"
    ]
    file_name: str = Field(..., min_length=3, max_length=255)
    file_size_bytes: int = Field(default=102400, ge=128, le=52_428_800)
    declared_owner: str = Field(..., min_length=2, max_length=120)
    declared_area_acres: float = Field(..., gt=0, le=50000)
    registration_year: int = Field(default=2025, ge=1950, le=2030)


class LandRecordCreate(BaseModel):
    survey_number: str = Field(..., min_length=3, max_length=64)
    title: str = Field(..., min_length=3, max_length=200)
    state: str = Field(..., min_length=2, max_length=80)
    district: str = Field(..., min_length=2, max_length=80)
    taluk: str = Field(..., min_length=2, max_length=80)
    village: str = Field(..., min_length=2, max_length=120)
    extent_acres: float = Field(..., gt=0, le=50000)
    land_type: Literal["agricultural", "residential", "forest_buffer", "commercial"] = "agricultural"
    ownership_summary: str = Field(..., min_length=3, max_length=240)
    geometry: str = Field(
        default="POLYGON((77.590 12.970, 77.596 12.970, 77.596 12.976, 77.590 12.976, 77.590 12.970))",
        min_length=7,
    )

    @field_validator("geometry")
    @classmethod
    def validate_wkt(cls, value: str) -> str:
        try:
            geom = shapely_wkt.loads(value.strip())
        except ShapelyError as exc:
            raise ValueError(f"Invalid WKT geometry: {exc}") from exc
        if geom.is_empty:
            raise ValueError("Geometry cannot be empty.")
        return geom.wkt


class LandRecordRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    owner_id: int
    survey_number: str
    title: str
    state: str
    district: str
    taluk: str
    village: str
    extent_acres: float
    extent_hectares: float
    land_type: str
    ownership_summary: str
    verification_status: str
    risk_score: float
    risk_level: str
    is_synthetic_demo: bool
    geometry: str
    centroid_lat: Optional[float] = None
    centroid_lng: Optional[float] = None
    document_count: int = 0
    created_at: datetime
    updated_at: datetime


class VerificationRequestRead(BaseModel):
    id: int
    request_code: str
    land_record_id: int
    citizen_id: int
    survey_number: str
    parcel_title: str
    state: str
    district: str
    village: str
    extent_acres: float
    status: str
    priority: str
    risk_score: float
    risk_level: str
    ai_risk_indicators: List[Dict[str, Any]]
    review_comments: Optional[str] = None
    assigned_officer_id: Optional[int] = None
    assigned_officer_email: Optional[str] = None
    is_synthetic_demo: bool
    submitted_at: datetime
    reviewed_at: Optional[datetime] = None


class DocumentFieldComparison(BaseModel):
    field_name: str
    record_value: str
    document_value: str
    matches: bool


class VerificationWorkspaceDetail(BaseModel):
    request: VerificationRequestRead
    land_record: LandRecordRead
    documents: List[LandDocumentRead]
    field_comparisons: List[DocumentFieldComparison]
    audit_history: List["AuditLogRead"]


class OfficerDecisionInput(BaseModel):
    action: Literal["approve", "reject", "request_correction"]
    review_comments: str = Field(..., min_length=4, max_length=1000)


class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    message: str
    category: str
    is_read: bool
    created_at: datetime


class AuditLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_id: Optional[int] = None
    actor_email: str
    actor_role: str
    action: str
    target_type: str
    target_id: str
    details: Dict[str, Any]
    created_at: datetime


class CitizenDashboardStats(BaseModel):
    total_registered_parcels: int
    uploaded_documents: int
    verified_parcels: int
    pending_applications: int
    correction_requested_count: int
    unread_notifications: int
    recent_activities: List[AuditLogRead]


class DistrictStatItem(BaseModel):
    district: str
    state: str
    total_records: int
    verified_count: int
    pending_count: int
    flagged_count: int


class OfficerDashboardStats(BaseModel):
    pending_document_verifications: int
    assigned_requests: int
    completed_verifications: int
    flagged_inconsistencies: int
    district_stats: List[DistrictStatItem]
    recent_activities: List[AuditLogRead]


class AdminDashboardStats(BaseModel):
    total_users: int
    total_land_records: int
    total_demo_records: int
    total_uploaded_documents: int
    pending_officer_approvals: int
    suspicious_records: int
    verified_records: int
    pending_records: int
    district_analytics: List[DistrictStatItem]
    recent_activities: List[AuditLogRead]


class AdminUserAuthorizationInput(BaseModel):
    role: UserRole
    verification_status: VerificationStatus = VerificationStatus.VERIFIED
    is_active: bool = True


class GisParcelFeature(BaseModel):
    id: int
    survey_number: str
    subdivision_number: Optional[str] = None
    title: str
    state: str
    district: str
    taluk: str = ""
    village: str
    extent_acres: float
    extent_hectares: float
    land_type: str
    verification_status: str
    risk_score: float = 0.0
    risk_level: str
    is_synthetic_demo: bool
    official_boundary_source: str = "user_submitted"
    boundary_notice: str
    centroid_lat: float
    centroid_lng: float
    polygon_latlngs: List[List[float]]
    geometry_geojson: Dict[str, Any] = Field(default_factory=dict)
    linked_document_count: int = 0
    spatial_issue_count: int = 0
    has_history: bool = False


class AnalyticsSeriesPoint(BaseModel):
    label: str
    count: int
    secondary_count: int = 0


class LandAnalyticsResponse(BaseModel):
    data_source_label: str
    spatial_engine: Dict[str, Any] = Field(default_factory=dict)
    total_records: int
    synthetic_demo_records: int
    total_mapped_parcels: int = 0
    parcels_with_linked_documents: int = 0
    matched_records: int = 0
    unmatched_records: int = 0
    spatial_inconsistencies: int = 0
    overlapping_geometry_alerts: int = 0
    pending_human_reviews: int = 0
    historical_comparison_available: int = 0
    district_records: List[DistrictStatItem]
    verification_trends: List[AnalyticsSeriesPoint]
    document_processing: List[AnalyticsSeriesPoint]
    pending_analysis: List[AnalyticsSeriesPoint]
    risk_distribution: List[AnalyticsSeriesPoint]
    monthly_activity: List[AnalyticsSeriesPoint]


class SpatialValidationRequest(BaseModel):
    parcel_id: Optional[int] = None
    geometry_wkt: Optional[str] = None
    declared_acres: Optional[float] = Field(default=None, gt=0)


class DocumentMatchRequest(BaseModel):
    document_id: int


class SpatialReviewSubmitRequest(BaseModel):
    comments: str = Field(..., min_length=4, max_length=1000)


class AdminUserDirectoryResponse(PaginatedResponse[UserRead]):
    pass
