# API Documentation — LandTrace AI

- **Base URL (Production)**: `https://landtrace-ai-backend.onrender.com`
- **Base URL (Local Dev)**: `http://localhost:8000`
- **OpenAPI / Swagger UI**: `/docs` | **JSON Schema**: `/api/v1/openapi.json`
- **API Prefix**: `/api/v1` (except `GET /` root status)
- **Authentication**: Bearer JWT (`Authorization: Bearer <access_token>`) for protected endpoints

---

## 1. Root & Health

| Method | Endpoint | Auth | Response | Description |
|---|---|---|---|---|
| `GET` | `/` | Public | `dict[str, str]` | Returns service name, version, `/docs`, and health URL |
| `GET` | `/api/v1/health` | Public | `HealthResponse` | Checks DB connectivity (`SELECT 1`), PostGIS/SQLite fallback state, and `parcels` count |

---

## 2. Authentication (`/api/v1/auth`)

| Method | Endpoint | Auth / Guard | Request / Response | Description |
|---|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public (`rate_limit: 30/min`) | `RegisterRequest` -> `RegisterResponse` (`201`) | Registers user; enforces `citizen` active role (`revenue_officer`/`administrator` enter `pending_verification`) |
| `POST` | `/api/v1/auth/login` | Public (`rate_limit: 30/min`) | `LoginRequest` -> `TokenResponse` | Verifies Argon2id password, records audit log, returns JWT access + rotated DB refresh token |
| `POST` | `/api/v1/auth/refresh` | Refresh Token (`60/min`) | `RefreshRequest` -> `TokenResponse` | Rotates refresh token; revokes all user refresh tokens if token reuse is detected |
| `POST` | `/api/v1/auth/logout` | Public | `LogoutRequest` -> `MessageResponse` | Marks matching refresh token as revoked |
| `POST` | `/api/v1/auth/forgot-password` | Public (`20/min`) | `ForgotPasswordRequest` -> `ForgotPasswordResponse` | Issues single-use 30-min reset token hash (`dev_reset_token` exposed only in local/dev/test envs) |
| `POST` | `/api/v1/auth/reset-password` | Public (`20/min`) | `ResetPasswordRequest` -> `MessageResponse` | Updates password via valid reset token, revokes active refresh tokens, logs audit event |

---

## 3. Users & Role Requests (`/api/v1/users`)

| Method | Endpoint | Auth / Role | Request / Response | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/users/me` | `get_current_user` | `-> UserRead` | Returns authenticated user's profile |
| `PATCH` | `/api/v1/users/me` | `get_current_user` | `UserProfileUpdate -> UserRead` | Updates `full_name`, `mobile_number`, `state`, and `district` |
| `GET` | `/api/v1/users/officer/jurisdiction` | `REVENUE_OFFICER`, `ADMINISTRATOR` | `-> dict[str, str]` | Returns officer/admin jurisdiction clearance summary |
| `GET` | `/api/v1/users/admin/pending-verifications` | `ADMINISTRATOR` | `-> List[UserRead]` | Lists accounts awaiting role approval (`pending_verification`) |
| `PATCH` | `/api/v1/users/admin/{user_id}/role` | `ADMINISTRATOR` | `AdminRoleUpdate -> UserRead` | Assigns role/verification status, creates notification & `USER_ROLE_ASSIGNED` audit log |

---

## 4. Citizen Portfolio (`/api/v1/citizen`)

All routes require `get_current_user` and isolate records strictly by `owner_id == current_user.id`.

| Method | Endpoint | Request / Response | Description |
|---|---|---|---|
| `GET` | `/api/v1/citizen/dashboard` | `-> CitizenDashboardStats` | Returns parcel, document, application, unread notification counts, and recent audit logs |
| `GET` | `/api/v1/citizen/records` | `q`, `district`, `status`, `page`, `page_size` -> `PaginatedResponse[LandRecordRead]` | Lists paginated land records owned by the authenticated citizen |
| `POST` | `/api/v1/citizen/records` | `LandRecordCreate` -> `LandRecordRead` (`201`) | Creates a `LandRecord` (WKT geometry SRID 4326) and auto-creates a `VerificationRequest` |
| `GET` | `/api/v1/citizen/records/{record_id}` | `-> dict[str, object]` | Returns `{"record": LandRecordRead, "documents": List[LandDocumentRead]}` |
| `POST` | `/api/v1/citizen/records/{record_id}/documents` | `LandDocumentCreate` -> `LandDocumentRead` (`201`) | Attaches supporting document metadata and computes area/owner variance indicators |
| `GET` | `/api/v1/citizen/applications` | `-> PaginatedResponse[VerificationRequestRead]` | Lists verification requests submitted by the authenticated user |

---

## 5. Land Records & Duplicate Resolution (`/api/v1/records`)

| Method | Endpoint | Auth / Scope | Description |
|---|---|---|---|
| `GET` | `/api/v1/records` | `get_current_user` (citizens see own only) | Searches non-synthetic `LandRecord`s (`q`, `district`, `village`, `status`, `include_archived`, `page`, `page_size`) |
| `GET` | `/api/v1/records/duplicates` | `get_current_user` | Lists flagged `LandRecordDuplicateCandidate` pairs accessible to the user |
| `POST` | `/api/v1/records/duplicates/scan` | `get_current_user` | Scans accessible non-synthetic records for normalized survey/location & SHA-256 duplicates |
| `POST` | `/api/v1/records/duplicates/{candidate_id}/review` | `get_current_user` (citizen restricted to own) | Marks pair `confirm_distinct`, `dismiss`, or `merge_into_primary` (archives secondary as `archived_merged`) |
| `GET` | `/api/v1/records/{record_id}` | `get_current_user` (owner-checked) | Returns authorized record detail and linked documents |
| `PATCH` | `/api/v1/records/{record_id}` | `get_current_user` (owner-checked) | Updates metadata or WKT polygon geometry with audit logging |

---

## 6. Officer & Admin Governance (`/api/v1/officer`, `/api/v1/admin`)

### Officer Routes (`REVENUE_OFFICER` or `ADMINISTRATOR`)
- `GET /api/v1/officer/dashboard` -> `OfficerDashboardStats` — Queue metrics, assigned counts, flagged submissions, district breakdown, recent officer logs.
- `GET /api/v1/officer/verifications` -> `PaginatedResponse[VerificationRequestRead]` — Filter queue by `status`, `priority`, `district`, `q`, `assigned_only`.
- `GET /api/v1/officer/verifications/{request_id}` -> `VerificationWorkspaceDetail` — Evidence bundle (field comparisons, documents, audit history).
- `POST /api/v1/officer/verifications/{request_id}/claim` -> `VerificationRequestRead` — Claims unassigned request (`status -> in_review`) via `OfficerAssignment`.
- `POST /api/v1/officer/verifications/{request_id}/decision` (`OfficerDecisionInput`) -> `VerificationRequestRead` — Applies `approve`, `reject`, or `request_correction`, updates parcel status, notifies citizen, logs audit.

### Admin Routes (`ADMINISTRATOR` only)
- `GET /api/v1/admin/dashboard` -> `AdminDashboardStats` — Platform user, record, document, pending approval, suspicious, and district counts.
- `GET /api/v1/admin/users` -> `PaginatedResponse[UserRead]` — Paginated user directory (`q`, `role`, `verification_status`).
- `PATCH /api/v1/admin/users/{user_id}/authorization` (`AdminUserAuthorizationInput`) -> `UserRead` — Updates role, verification status, and active flag (blocks self-demotion/self-deactivation).
- `GET /api/v1/admin/audit-logs` -> `PaginatedResponse[AuditLogRead]` — Queries immutable `AuditLog` entries (`action`, `actor_role`, `q`).

---

## 7. Document Intelligence (`/api/v1/documents`)

All endpoints require `get_current_user` with uploader/ownership checks (`_assert_document_access`) unless noted:

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/documents/capabilities` | Reports active `storage_backend`, `max_upload_size_bytes`, formats, and OCR engine/language availability |
| `POST` | `/api/v1/documents/upload` | Multipart upload (`files`, `land_record_id`, `auto_process`, `preferred_engine`; rate limit `25/min`) |
| `GET` | `/api/v1/documents` | Lists scoped documents (`q`, `processing_status`, `document_type`, `review_status`, `page`, `page_size`) |
| `POST` | `/api/v1/documents/compare` | Compares 2–6 accessible documents field-by-field and saves `DocumentComparisonResult` |
| `POST` | `/api/v1/documents/duplicates/{match_id}/review` | **Officer/Admin only**: marks `DuplicateMatch` as `confirmed_duplicate` or `dismissed` |
| `GET` | `/api/v1/documents/{document_id}` | Returns `document`, `latest_job`, and `review_history` |
| `GET` | `/api/v1/documents/{document_id}/preview` | Streams binary inline (`Content-Disposition: inline`, `X-Content-Type-Options: nosniff`) |
| `GET` | `/api/v1/documents/{document_id}/download` | Streams binary as attachment and records `DOCUMENT_DOWNLOADED` audit log |
| `DELETE` | `/api/v1/documents/{document_id}` | **Uploader or Admin only**: deletes DB record and stored binary, logs `DOCUMENT_DELETED` |
| `GET` | `/api/v1/documents/{document_id}/processing-status` | Returns latest `DocumentProcessingJob` |
| `POST` | `/api/v1/documents/{document_id}/process` | Runs OpenCV -> OCR -> extraction -> classification -> duplicate -> risk pipeline |
| `GET` | `/api/v1/documents/{document_id}/extracted-data` | Returns document summary, `raw_ocr_text`, per-page OCR, 12 extracted fields, duplicates, and latest job |
| `GET` | `/api/v1/documents/{document_id}/duplicates` | Lists pairwise `DuplicateMatch` detections for the document |
| `GET` | `/api/v1/documents/{document_id}/risk-analysis` | Returns explainable `RiskAnalysisBundle` + non-legal disclaimer |
| `POST` | `/api/v1/documents/{document_id}/review` | Saves manual OCR corrections; `verify`/`request_correction`/`reject` gated to `REVENUE_OFFICER`/`ADMINISTRATOR` |
| `GET` | `/api/v1/documents/{document_id}/report` | Generates full verification report JSON |

---

## 8. GIS, Spatial Workbench & Analytics (`/api/v1/gis`)

All routes require `get_current_user`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/gis/parcels` | Lists accessible parcels (`state`, `district`, `village`, `status`, `q`, `include_demo`) |
| `GET` | `/api/v1/gis/parcels/geojson` | Exports accessible parcels as RFC 7946 `FeatureCollection` with `spatial_engine` metadata |
| `GET` | `/api/v1/gis/parcels/{parcel_id}` | Returns parcel metadata, UTM metrics, validation issues, risk indicators, history summary, linked docs |
| `GET` | `/api/v1/gis/parcels/{parcel_id}/spatial-analysis` | Alias returning spatial analysis bundle for a parcel |
| `POST` | `/api/v1/gis/spatial-validation` | Validates ad-hoc WKT or persists spatial validation checks across accessible parcels |
| `POST` | `/api/v1/gis/document-matching` | Scores OCR entities/coordinates against parcels, preserving ambiguity (`is_ambiguous`) |
| `GET` | `/api/v1/gis/risk-indicators` | Paginated `SpatialRiskIndicator` list (`parcel_id`, `severity`) |
| `POST` | `/api/v1/gis/risk-indicators/{parcel_id}/submit-review` | Marks open `SpatialValidationIssue`s `submitted_for_review`, creates notification & audit log |
| `GET` | `/api/v1/gis/historical-comparison/{parcel_id}` | Compares dated `LandRecordHistory` snapshots (`history_available: false` when `< 2`) |
| `GET` | `/api/v1/gis/parcels/{parcel_id}/verification-summary` | Combines spatial analysis, document matches, history, and risks |
| `GET` | `/api/v1/gis/analytics` | Aggregates parcel, document, verification, spatial issue, and monthly audit analytics |
| `POST` | `/api/v1/gis/tools/distance` | Computes WGS84 geodesic centroid distance & UTM projected boundary distance |
| `POST` | `/api/v1/gis/tools/point-in-polygon` | Checks `(lat, lng)` containment via PostGIS `ST_Covers` or Shapely fallback |
| `POST` | `/api/v1/gis/tools/intersection` | Computes intersection geometry, m²/acres area, and overlap percentages |
| `POST` | `/api/v1/gis/import/geojson` | Validates GeoJSON `Polygon`/`MultiPolygon` to WKT + UTM metrics and optionally attaches to `land_record_id` |

---

## 9. AI Land Assistant, Notifications & Baseline Parcels

### AI Assistant (`/api/v1/ai`, authenticated)
- `GET /api/v1/ai/status` — Reports whether Gemini is configured (`gemini_api_key` present & `ai_external_enabled`), active model, and privacy mode without leaking keys.
- `GET /api/v1/ai/sources` — Lists the 7 verified TN/India governance sources from `VERIFIED_KNOWLEDGE_BASE`.
- `GET /api/v1/ai/conversations` — Lists up to 30 `AiConversation`s owned by `current_user`.
- `GET /api/v1/ai/conversations/{conversation_id}` — Fetches conversation + messages (owner-checked).
- `DELETE /api/v1/ai/conversations/{conversation_id}` — Deletes user's conversation (owner-checked).
- `POST /api/v1/ai/chat` (`rate_limit: 30/min`) — Processes unit conversions, local private record counts, and Gemini or offline RAG guidance.

### Notifications & Baseline Parcels (authenticated)
- `GET /api/v1/notifications` — Paginated account notifications.
- `PATCH /api/v1/notifications/{notification_id}/read` — Marks notification read.
- `POST /api/v1/notifications/read-all` — Marks all notifications for `current_user` read.
- `GET /api/v1/parcels` & `POST /api/v1/parcels` — Lists or creates baseline `Parcel` telemetry rows (`409` on duplicate `parcel_code`).
