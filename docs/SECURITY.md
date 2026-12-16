# Security Architecture & Controls — LandTrace AI

This document summarizes only security controls verified directly in `backend/app/core/security.py`, `backend/app/core/config.py`, `backend/app/core/rate_limit.py`, `backend/app/main.py`, `backend/app/api/`, `backend/app/services/`, and `frontend/vercel.json`.

---

## 1. Authentication, Password Hashing & Token Lifecycle

- **Argon2id Password Hashing**: Passwords are hashed via `argon2-cffi` (`PasswordHasher(time_cost=2, memory_cost=65536, parallelism=2)`).
- **HS256 Short-Lived Access JWTs**: Signed using `JWT_SECRET_KEY` (`ACCESS_TOKEN_EXPIRE_MINUTES = 15`). In `APP_ENV=production`, `Settings.validate_production_secret` blocks startup if `JWT_SECRET_KEY` is shorter than 32 characters.
- **Database-Backed Refresh Token Rotation**: Refresh tokens (`7` days standard, `30` days with "Remember me") are stored strictly as `SHA-256` hashes in `refresh_tokens`. Every refresh rotates the token (`replaced_by_jti`); if a previously revoked refresh token is presented again, all active refresh tokens for that user are immediately revoked.
- **Password Reset Tokens**: Single-use `32`-byte URL-safe tokens expire in 30 minutes and are stored as `SHA-256` digests (`password_reset_tokens`). In `production`, `dev_reset_token` is suppressed (`null`) from HTTP responses so reset secrets never leak over the wire. *(Note: No outbound SMTP email provider is currently integrated for emailing reset tokens in production.)*

---

## 2. Role-Based Access Control (RBAC) & Tenant Isolation

- **Privilege-Safe Registration**: `POST /api/v1/auth/register` always creates active users with role `citizen`. Requested `revenue_officer` or `administrator` accounts are placed in `pending_verification` until approved by an Administrator (`PATCH /api/v1/admin/users/{id}/authorization`).
- **Self-Lockout Protection**: Administrators cannot demote or deactivate their own active administrator account via the authorization endpoint.
- **Owner-Scoped Queries**: Citizens can inspect, edit, download, preview, or delete only their own `land_records`, `land_documents`, `verification_requests`, `notifications`, and `ai_conversations`. Only the original uploader or an `administrator` can delete a document (`DELETE /api/v1/documents/{document_id}`).
- **Officer Verification Gate**: Approving or rejecting land verification queues and document human-review statuses (`verify`, `request_correction`, `reject`) strictly requires `REVENUE_OFFICER` or `ADMINISTRATOR` roles.

---

## 3. File Upload, Storage & Path Safety

- **Streaming Size Enforcement**: Multipart uploads enforce `MAX_UPLOAD_SIZE_BYTES` (`15 MB` default) while reading chunks (`read_upload_with_limit`).
- **Extension, Magic-Byte & Structural Checks**: Allows only `.pdf`, `.jpg`, `.jpeg`, `.png`, `.tiff`, `.tif`, inspects file magic headers, and parses PDFs via `fitz.open` (page count `>= 1`) or images via `PIL.Image.verify()` before saving.
- **Opaque Storage Keys**: Generates UUID-backed paths (`YYYY/MM/u{user_id}/{uuid4}{ext}`) and protects `LocalDocumentStorage` against directory traversal. Production uses private S3-compatible buckets (`STORAGE_BACKEND=s3`) with `Content-Disposition` + `X-Content-Type-Options: nosniff` on preview/download responses.

---

## 4. AI Data Privacy Boundary

- **Local Private Record Isolation**: Whenever a user asks the AI Land Assistant about their personal parcels, documents, or application status, `ai_assistant_service.py` queries the user's scoped database tables locally and explicitly disables external Gemini API calls (`external_ai_received_private_data = False`).
- **Backend-Only Secrets**: `GEMINI_API_KEY`, `DATABASE_URL`, `JWT_SECRET_KEY`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` exist solely on the backend and are never bundled into Vite `VITE_*` frontend variables.

---

## 5. HTTP Hardening, CORS, Rate Limiting & Auditing

- **Browser Security Headers**: Both FastAPI (`SecurityHeadersMiddleware`) and Vercel (`frontend/vercel.json`) emit `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`; FastAPI additionally sends `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`.
- **Strict CORS**: Configures explicit `CORS_ORIGINS` with `allow_credentials=True` (wildcard `*` disallowed with credentials).
- **Rate Limiting**: In-memory sliding 60-second window per client IP + route group (`auth`: 20–60/min, `upload`: 25/min, `ai`: 30/min). *(Limitation: per-worker in-memory counters; not shared across multi-process deployments unless backed by Redis.)*
- **Audit Trail**: Authentication events, role changes, document downloads/deletions, verification decisions, and duplicate merges write immutable `audit_logs` records.
