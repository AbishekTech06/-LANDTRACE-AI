# Implemented Features — LandTrace AI

All features documented below are directly verified in the backend routers (`backend/app/api/v1/`) and frontend pages (`frontend/src/pages/`).

---

## 1. Authentication, Onboarding & Role Governance
- **Public Landing & Interactive Preview (`/`)**: Highlights core PostGIS, OCR, and Spatial Workbench capabilities alongside six workspace cards and real health/architecture guarantees.
- **Role-Aware Registration (`/register`) & Sign In (`/login`)**: Citizens, Revenue Officers, and Administrators can register; backend strictly enforces `citizen` initial access and routes Officer/Admin requests into `pending_verification` until an existing Administrator approves them. Supports 7-day or 30-day (`Remember me`) rotated refresh tokens.
- **Password Reset Flow (`/forgot-password`)**: Generates single-use SHA-256 hashed 30-minute reset tokens stored in `password_reset_tokens`. *(In `APP_ENV=production`, `dev_reset_token` is omitted from HTTP responses; no outbound SMTP provider is configured yet.)*
- **First-Login Guide & Help (`/how-it-works`)**: Explains the end-to-end 9-step land workflow and clearly distinguishes OCR extraction from statutory title verification.

## 2. Role Dashboards & Portfolio Management
- **Dynamic Home Command Center (`/dashboard`)**: Routes Citizens to `CommandCenterPage`, Revenue Officers to `OfficerDashboardPage`, and Administrators to `AdminDashboardPage`.
- **Citizen Portfolio (`/citizen`)**: Displays live registered parcel counts, SHA-256 verified document counts, pending applications, searchable holdings (`survey_number`, `district`, `status`), new land record submission (`WKT` geometry + metadata), and supporting document linking.
- **Officer Verification Workspace (`/officer`)**: Displays district metrics, queue filters (`status`, `priority`, `district`, `assigned_only`), claim locking (`POST /officer/verifications/{id}/claim`), evidence review, and decision submission (`approve`, `reject`, `request_correction`).
- **Administrator Control Center (`/admin`)**: Displays platform totals, pending Officer/Admin role approvals (`PATCH /admin/users/{id}/authorization`), user directory filtering, and searchable immutable `AuditLog` inspection.

## 3. Land Records & Safe Duplicate Resolution (`/land-records`)
- **Record Directory & Filtering**: Search non-synthetic records by `survey_number`, `title`, `village`, `taluk`, `district`, status, and archived visibility.
- **Duplicate Record Candidate Scanner (`POST /api/v1/records/duplicates/scan`)**: Detects potential duplicate records using normalized `(district, village, survey_number, subdivision_number)` keys and shared linked document `SHA-256` hashes.
- **Non-Destructive Human Merge Workflow (`POST /api/v1/records/duplicates/{id}/review`)**: Allows owners or officers to mark candidates `confirm_distinct`, `dismiss`, or `merge_into_primary` — re-linking associated documents and history without erasing original audit records (archived rows receive status `archived_merged`).

## 4. Document Intelligence Workspace (9 Sub-Modules under `/documents/*`)
1. **Upload Center (`/documents/upload`)**: Drag-and-drop multi-file upload (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.tiff`, `.tif`, max 15 MB), optional parcel linking, and immediate OCR triggering.
2. **Processing Monitor (`/documents/processing`)**: Tracks `DocumentProcessingJob` progress, active OCR engine (`pymupdf_unicode_text`, `tesseract`, or `rapidocr`), preprocessing steps, and missing-dependency warnings.
3. **OCR Extraction Workspace (`/documents/ocr`)**: Side-by-side inline binary document preview (`GET /documents/{id}/preview`), full extracted Unicode text, per-page confidence badges, and 12 extracted structured land fields.
4. **Document Classification (`/documents/classification`)**: Rule-based classification (`patta`, `chitta`, `adangal`, `sale_deed`, `encumbrance_certificate`, `fmb_sketch`, `land_tax_receipt`, `other_land_document`, `unknown_non_land`) with score explanation.
5. **Multi-Document Comparison (`/documents/compare`)**: Side-by-side field matrix comparing 2–6 selected documents for matching or conflicting values (`survey_number`, `owner_name`, `village`, `land_extent`, etc.), saved to `document_comparison_results`.
6. **Document Duplicate Detection (`/documents/duplicates`)**: Identifies `exact_duplicate` (matching SHA-256), `near_duplicate` (`>= 0.78`), and `potentially_related` (`>= 0.45`) uploads, with officer resolution (`confirmed_duplicate` / `dismissed`).
7. **Risk Analysis (`/documents/risk`)**: Lists explainable document risk flags (low OCR confidence, missing registration reference, unrecognized type, duplicate flags, parcel variance) alongside an explicit non-legal disclaimer.
8. **Human Verification Workspace (`/documents/review`)**: Enables users/officers to correct extracted OCR fields manually (preserving `original_ocr_value`) and triggers officer-gated verification actions (`verify`, `request_correction`, `reject`).
9. **Verification Report & Export (`/documents/report`)**: Generates a consolidated JSON verification bundle and supports original binary downloads (`GET /documents/{id}/download`) or deletion by the uploader/admin.

## 5. GIS Explorer, Land Analytics & Spatial Workbench
- **GIS Explorer (`/gis-map`)**: Interactive Leaflet + OpenStreetMap map visualizing accessible SRID `4326` parcel polygons, GeoJSON export (`GET /gis/parcels/geojson`), state/district/village filters, parcel selection inspector, spatial risk flags, and historical comparison summaries. Displays clean empty states when `parcel_count` is `0`.
- **Land Analytics (`/analytics`)**: Server-aggregated charts (`Recharts`) covering parcel status distribution, verification queue counts, document classifications, spatial validation issue breakdown, district summaries, and monthly audit activity filtered by district, village, and date range.
- **Spatial Workbench (`/workbench`)**:
  - **Geometry Validation (`POST /gis/spatial-validation`)**: Checks ad-hoc WKT or stored parcels for topology validity, self-intersection, UTM area vs. declared acreage variance (`> 15%`), duplicate geometries, and overlapping neighbors (`> 1.0 m²`).
  - **Distance Measurement (`POST /gis/tools/distance`)**: Computes WGS84 geodesic centroid distance and UTM projected nearest-boundary distance.
  - **Point-in-Polygon (`POST /gis/tools/point-in-polygon`)**: Uses PostGIS `ST_Covers` (or Shapely fallback) to test coordinate containment against ad-hoc WKT or accessible parcels.
  - **Polygon Intersection (`POST /gis/tools/intersection`)**: Calculates overlap polygon geometry, intersection area (m² / acres), and coverage percentages.
  - **GeoJSON Import (`POST /gis/import/geojson`)**: Validates RFC 7946 `Polygon`/`MultiPolygon` features, converts to WKT + UTM metrics, and optionally attaches to a land record.
  - **Document-to-Parcel Matching (`POST /gis/document-matching`)**: Scores OCR entities and coordinates against parcels while preserving ambiguity (`is_ambiguous=true` rather than auto-picking).

## 6. Bilingual AI Land Assistant, Notifications & Profile
- **AI Land Assistant (`/assistant` & Floating Drawer)**: Persistent user-scoped chat conversations (`ai_conversations` / `ai_messages`), quick English/Tamil prompts, exact Indian area unit conversions, local private record counts, and optional `gemini-3.5-flash-lite` + 7-source Offline RAG responses with clickable source citations.
- **Notifications (`/notifications`)**: Paginated account alerts for parcel submissions, verification decisions, role updates, and spatial review submissions with single and bulk read marking.
- **Profile & Settings (`/profile`)**: Update `full_name`, `mobile_number`, `state`, and `district`, switch preferred AI language (`Auto` / `EN` / `தமிழ்`), manually rotate refresh tokens, or reopen the onboarding guide.
