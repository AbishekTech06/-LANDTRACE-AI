# Database Schema Reference — LandTrace AI

LandTrace AI manages **24 database tables** across **6 Alembic migrations** (`0001` through `0006`) using SQLAlchemy 2.0 and GeoAlchemy2. All spatial geometry columns use `GeoGeometry(geometry_type="GEOMETRY", srid=4326)`, compiling to PostGIS `geometry(GEOMETRY, 4326)` in PostgreSQL/Supabase and Shapely-validated WKT `TEXT` in SQLite fallback mode.

![Database Architecture Diagram](architecture/database-architecture.png)

---

## 1. Domain Summary

| Domain | Tables | Primary Purpose |
|---|---|---|
| **Identity & Governance** | `users`, `refresh_tokens`, `password_reset_tokens`, `notifications`, `audit_logs` | Accounts, Argon2id credentials, RBAC roles, token rotation, alerts, audit trail |
| **Parcels & Verification** | `parcels`, `land_records`, `verification_requests`, `officer_assignments`, `land_record_duplicate_candidates` | Spatial holdings, verification queue, officer assignments, duplicate merge workflow |
| **Document & OCR Pipeline** | `land_documents`, `document_processing_jobs`, `document_ocr_pages`, `extracted_land_fields`, `document_comparison_results`, `duplicate_matches`, `document_risk_indicators`, `document_review_history` | File storage metadata, SHA-256 integrity, per-page OCR, 12-field extraction, comparison, duplicates, risks, review edits |
| **Spatial Analysis & AI Memory** | `land_record_history`, `document_parcel_matches`, `spatial_validation_issues`, `spatial_risk_indicators`, `ai_conversations`, `ai_messages` | Temporal parcel snapshots, parcel matching, topology/overlap findings, EN/TA assistant history |

---

## 2. Core Enums (`backend/app/models/user.py`)

- `UserRole`: `"citizen"`, `"revenue_officer"`, `"administrator"`
- `VerificationStatus`: `"verified"`, `"pending_verification"`, `"rejected"`

---

## 3. Identity & Governance Tables

| Table | Key Columns & Types | Relationships & Indexes |
|---|---|---|
| `users` | `id` (PK), `full_name` (`String(120)`), `email` (`String(255)`, unique), `mobile_number` (`String(20)`), `password_hash` (`String(255)`), `state` (`String(80)`), `district` (`String(80)`), `role` (`String(32)` default `"citizen"`), `requested_role` (`String(32)`), `verification_status` (`String(32)`), `terms_accepted` (`Boolean`), `terms_accepted_at` (`DateTime`), `is_active` (`Boolean`), `last_login_at` (`DateTime?`), `created_at`, `updated_at` | Unique idx `email`; idx `role` |
| `refresh_tokens` | `id` (PK), `user_id` (FK -> `users.id` CASCADE), `jti` (`String(64)`, unique), `token_hash` (`String(64)`, unique), `expires_at`, `revoked_at?`, `replaced_by_jti?`, `created_at` | Supports single-use rotation & reuse revocation |
| `password_reset_tokens` | `id` (PK), `user_id` (FK -> `users.id` CASCADE), `token_hash` (`String(64)`, unique), `expires_at`, `used_at?`, `created_at` | Stores SHA-256 digest of 30-min reset tokens |
| `notifications` | `id` (PK), `user_id` (FK -> `users.id` CASCADE), `title` (`String(160)`), `message` (`String(500)`), `category` (`String(32)`), `is_read` (`Boolean`), `created_at` | Indexed on `user_id`, `created_at` |
| `audit_logs` | `id` (PK), `actor_id` (FK -> `users.id` SET NULL, nullable), `actor_email`, `actor_role`, `action` (`String(80)`), `target_type` (`String(64)`), `target_id` (`String(64)`), `details` (`JSON`), `created_at` | Immutable activity trail; indexed on `actor_id`, `action`, `created_at` |

---

## 4. Parcels & Verification Tables

| Table | Key Columns & Types | Relationships & Spatial Indexes |
|---|---|---|
| `parcels` | `id` (PK), `parcel_code` (`String(64)`, unique), `title`, `region`, `area_hectares` (`Float`), `ndvi_score` (`Float`), `status`, `geometry` (`GeoGeometry(4326)`), `created_at` | `ix_parcels_parcel_code`, PG GIST `ix_parcels_geometry_gist` |
| `land_records` | `id` (PK), `owner_id` (FK -> `users.id` CASCADE), `survey_number` (`String(64)`, unique), `subdivision_number?`, `title`, `state`, `district`, `taluk`, `village`, `extent_acres`, `extent_hectares`, `land_type`, `ownership_summary`, `verification_status`, `risk_score`, `risk_level`, `is_synthetic_demo`, `official_boundary_source`, `geometry` (`GeoGeometry(4326)`), `created_at`, `updated_at` | PG GIST `ix_land_records_geometry_gist`, SQLite `ix_land_records_spatial_lookup`, composite `ix_land_records_location_lookup` |
| `verification_requests` | `id` (PK), `request_code` (`String(48)`, unique), `land_record_id` (FK -> `land_records.id` CASCADE), `citizen_id` (FK -> `users.id` CASCADE), `status`, `priority`, `ai_risk_indicators` (`JSON`), `review_comments?`, `submitted_at`, `reviewed_at?`, `updated_at` | Links parcel submissions to officer verification queue |
| `officer_assignments` | `id` (PK), `verification_request_id` (FK -> `verification_requests.id` CASCADE, unique), `officer_id` (FK -> `users.id` CASCADE), `assigned_by_id?` (FK -> `users.id` SET NULL), `district`, `assigned_at`, `is_active` | 1:1 active claim ownership per verification request |
| `land_record_duplicate_candidates` | `id` (PK), `source_record_id` (FK -> `land_records.id` CASCADE), `candidate_record_id` (FK -> `land_records.id` CASCADE), `match_rule`, `match_reason`, `confidence_score`, `review_status`, `merged_into_record_id?` (FK -> `land_records.id` SET NULL), `reviewed_by_id?` (FK -> `users.id` SET NULL), `review_notes?`, `created_at`, `reviewed_at?` | Tracks non-destructive duplicate review and archival merges |

---

## 5. Document Intelligence & OCR Tables

| Table | Key Columns & Types | Purpose |
|---|---|---|
| `land_documents` | `id` (PK), `land_record_id?` (FK -> `land_records.id` SET NULL), `uploaded_by_id` (FK -> `users.id` CASCADE), `document_type`, `file_name`, `original_filename?`, `mime_type`, `file_size_bytes`, `document_hash` (SHA-256), `storage_backend`, `storage_key?`, `extracted_fields` (`JSON`), `comparison_status`, `processing_status`, `predicted_document_type?`, `classification_confidence?`, `classification_explanation?`, `raw_ocr_text?`, `ocr_confidence?`, `detected_languages` (`JSON`), `review_status`, `uploaded_at`, `updated_at` | Master document metadata, hash & classification record |
| `document_processing_jobs` | `id` (PK), `document_id` (FK -> `land_documents.id` CASCADE), `status`, `ocr_engine`, `pages_processed`, `preprocessing_applied` (`JSON`), `dependency_warning?`, `error_message?`, `started_at`, `completed_at?` | Asynchronous/synchronous OCR execution job log |
| `document_ocr_pages` | `id` (PK), `document_id` (FK -> `land_documents.id` CASCADE), `page_number`, `ocr_engine`, `raw_text`, `confidence`, `detected_language`, `low_confidence_flag`, `preprocessing_metrics` (`JSON`), `created_at` | Per-page raw OCR text & confidence (`ix_document_ocr_pages_doc_page`) |
| `extracted_land_fields` | `id` (PK), `document_id` (FK -> `land_documents.id` CASCADE), `field_key`, `field_label`, `normalized_value?`, `original_ocr_value?`, `corrected_value?`, `confidence`, `is_low_confidence`, `source_page?`, `text_evidence?`, `manually_corrected`, `updated_at` | 12 structured fields with correction history (`ix_extracted_land_fields_doc_key`) |
| `document_comparison_results` | `id` (PK), `created_by_id` (FK -> `users.id` CASCADE), `document_ids` (`JSON`), `field_matrix` (`JSON`), `summary` (`JSON`), `created_at` | Persisted 2–6 document field matrix comparisons |
| `duplicate_matches` | `id` (PK), `source_document_id` (FK -> `land_documents.id` CASCADE), `matched_document_id` (FK -> `land_documents.id` CASCADE), `match_category`, `similarity_score`, `match_reasons` (`JSON`), `review_status`, `reviewed_by_id?` (FK -> `users.id` SET NULL), `created_at` | Pairwise SHA-256 / similarity matches (`ix_duplicate_matches_pair_lookup`) |
| `document_risk_indicators` | `id` (PK), `document_id` (FK -> `land_documents.id` CASCADE), `risk_category`, `severity`, `risk_score`, `reason`, `supporting_references` (`JSON`), `ocr_confidence`, `recommended_action`, `created_at` | Explainable document risk indicators |
| `document_review_history` | `id` (PK), `document_id` (FK -> `land_documents.id` CASCADE), `reviewer_id?` (FK -> `users.id` SET NULL), `reviewer_email`, `reviewer_role`, `action`, `field_corrections` (`JSON`), `comments?`, `previous_review_status`, `new_review_status`, `created_at` | Immutable log of human OCR corrections & status reviews |

---

## 6. Spatial Analysis, History & AI Assistant Tables

| Table | Key Columns & Types | Purpose |
|---|---|---|
| `land_record_history` | `id` (PK), `land_record_id` (FK -> `land_records.id` CASCADE), `version_number`, `effective_date`, `owner_name`, `survey_number`, `subdivision_number?`, `extent_acres`, `extent_hectares`, `land_type`, `geometry` (`GeoGeometry(4326)`), `document_reference?`, `source_document_id?` (FK -> `land_documents.id` SET NULL), `change_summary`, `is_synthetic_demo`, `created_at` | Temporal parcel versions; PG GIST `ix_land_record_history_geometry_gist` |
| `document_parcel_matches` | `id` (PK), `document_id` (FK -> `land_documents.id` CASCADE), `land_record_id` (FK -> `land_records.id` CASCADE), `match_confidence`, `match_status`, `is_ambiguous`, `matched_fields` (`JSON`), `conflicting_fields` (`JSON`), `missing_fields` (`JSON`), `reviewed_by_id?` (FK -> `users.id` SET NULL), `created_at` | Document-to-parcel scoring preserving ambiguity |
| `spatial_validation_issues` | `id` (PK), `land_record_id` (FK -> `land_records.id` CASCADE), `related_parcel_id?` (FK -> `land_records.id` SET NULL), `issue_type`, `severity`, `spatial_operation`, `calculation_details` (`JSON`), `evidence`, `recommended_action`, `review_status`, `reviewer_comments?`, `created_at` | Topology, area mismatch, duplicate geometry & overlap issues |
| `spatial_risk_indicators` | `id` (PK), `land_record_id` (FK -> `land_records.id` CASCADE), `risk_category`, `severity`, `explanation`, `spatial_evidence` (`JSON`), `related_document_id?` (FK -> `land_documents.id` SET NULL), `review_recommendation`, `verification_status`, `created_at` | Synthesized spatial risk records |
| `ai_conversations` | `id` (PK), `user_id` (FK -> `users.id` CASCADE), `title`, `language`, `created_at`, `updated_at` | Per-user AI chat session metadata |
| `ai_messages` | `id` (PK), `conversation_id` (FK -> `ai_conversations.id` CASCADE), `role`, `content`, `provider_used`, `source_references` (`JSON`), `private_records_used`, `private_consent_granted`, `created_at` | Chat history tracking provider (`gemini_api` / `offline_rag` / `local_private_records`) |

---

## 7. Alembic Migration History (`backend/alembic/versions/`)

1. **`0001`**: Creates baseline `parcels` table.
2. **`0002`**: Creates `users`, `refresh_tokens`, and `password_reset_tokens`.
3. **`0003`**: Creates `land_records`, `land_documents`, `verification_requests`, `officer_assignments`, `notifications`, and `audit_logs`.
4. **`0004`**: Expands `land_documents` (`land_record_id` nullable, OCR/classification columns) and adds `document_processing_jobs`, `document_ocr_pages`, `extracted_land_fields`, `document_comparison_results`, `duplicate_matches`, `document_risk_indicators`, and `document_review_history`.
5. **`0005`**: Adds `subdivision_number` & `official_boundary_source` to `land_records`, creates PostGIS GIST indexes on `parcels` and `land_records`, and adds `land_record_history`, `document_parcel_matches`, `spatial_validation_issues`, and `spatial_risk_indicators`.
6. **`0006`**: Sets `SET NULL` cascade on `land_documents.land_record_id`, adds location/page/field/duplicate composite indexes plus `land_record_history` GIST index, and creates `land_record_duplicate_candidates`, `ai_conversations`, and `ai_messages`.
