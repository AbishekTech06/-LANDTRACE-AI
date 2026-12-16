# System Architecture — LandTrace AI

## 1. High-Level Topology

LandTrace AI uses a three-tier client-server architecture separating static browser delivery (**Vercel**), stateless API/OCR/GIS execution (**Render Docker**), and durable spatial + object persistence (**Supabase PostgreSQL/PostGIS + Supabase Storage**). In local development, **Docker Compose** runs the full stack locally with `postgis/postgis:16-3.4-alpine`.

![System Architecture Diagram](architecture/system-architecture.png)

---

## 2. Frontend Architecture (`frontend/src/`)

- **Entry & Routing (`App.tsx`)**: Wraps the application in `AuthProvider` (`context/AuthContext.tsx`) and `BrowserRouter`, exposing 27 routes across public onboarding, auth screens, role-routed dashboards (`/dashboard`, `/citizen`, `/officer`, `/admin`, `/design-system`), 9 document intelligence sub-pages (`/documents/*`), GIS modules (`/gis-map`, `/analytics`, `/workbench`), `/land-records`, `/assistant`, `/notifications`, and `/profile`.
- **Layout & Bright Design System (`layouts/DashboardShell.tsx`, `styles/tokens.css`, `styles/components.css`)**: Uses a fixed/collapsible left navigation sidebar (narrowing cleanly to a mobile drawer at small viewports), a contextual top bar with live PostGIS version badge, interactive guide modal (`FirstLoginGuideModal`), notification link, user menu, and a floating `AiAssistantWidget`.
- **API Client & Token Refresh (`services/api.ts`)**: Reads `import.meta.env.VITE_API_BASE_URL` (defaulting to relative `/api/...` proxied to `VITE_API_PROXY_TARGET` in local dev). Keeps access tokens in memory and intercepts `401` responses to rotate tokens via `POST /api/v1/auth/refresh` automatically before retrying.

---

## 3. Backend Architecture (`backend/app/`)

- **FastAPI Bootstrap (`main.py`)**: Registers `SecurityHeadersMiddleware`, configurable `CORSMiddleware` (`allow_credentials=True` with explicit origin allowlist), mounts `api_router` under `/api/v1`, and runs `init_database()` in `lifespan` (optional demo seeding only when `ENABLE_DEMO_SEEDING=true`, disabled in Docker Compose & Render).
- **Modular 12-Router API (`api/v1/`)**: Cleanly separates domain endpoints (`health`, `auth`, `users`, `citizen`, `records`, `officer`, `admin`, `documents`, `gis`, `assistant`, `notifications`, `parcels`).
- **Dual-Dialect Session Layer (`db/session.py`, `db/types.py`)**:
  - Normalizes raw `@` characters in PostgreSQL connection string passwords if unencoded.
  - Probes PostgreSQL on startup within `DB_CONNECT_TIMEOUT_SECONDS` (default `2s`) and checks `pg_extension` for `postgis`.
  - When unreachable and `ALLOW_SQLITE_FALLBACK=true`, transparently switches to SQLite (`WAL` mode + `PRAGMA foreign_keys=ON`) where `GeoGeometry` stores Shapely-validated WKT strings. In production (`render.yaml`) and Docker Compose, `ALLOW_SQLITE_FALLBACK=false` enforces fail-closed PostgreSQL + PostGIS operation.

---

## 4. Application Workflow Architecture

![Application Workflow Diagram](architecture/application-workflow.png)

1. **Citizen Intake**: Citizens register (strictly assigned `citizen` role), submit `LandRecord` entries with SRID 4326 WKT geometries (auto-creating a `VerificationRequest`), and upload deeds/Patta/Chitta scans.
2. **Automated Document Processing & Human Correction**: Uploaded binaries undergo structural validation, OpenCV cleanup, OCR (`Tesseract` or `RapidOCR`), regex field extraction, classification, duplicate detection, and explainable risk scoring. Users and officers can edit OCR fields while preserving original OCR text and audit trail rows.
3. **Geospatial Verification**: `SpatialValidationService` detects self-intersections, declared vs. UTM area discrepancies (`> 15%`), identical geometries, and cross-parcel overlaps (`> 1.0 m²`).
4. **Officer & Admin Governance**: Revenue Officers claim queue items and record `approve` / `reject` / `request_correction` decisions, or review/merge flagged duplicate land record pairs safely (`archived_merged`). Administrators oversee role promotions and `audit_logs`.

---

## 5. AI & Document Processing Pipeline

![AI and Document Processing Pipeline](architecture/ai-document-processing.png)

### Document Intake & Storage (`document_storage_service.py`)
- Streams uploads with a hard byte cap (`MAX_UPLOAD_SIZE_BYTES`, default 15 MB), sanitizes filenames, verifies file extension + magic bytes, validates PDF pages (`fitz.open`) or image structure (`PIL.Image.verify()`), and computes `SHA-256`.
- Writes to `LocalDocumentStorage` (default dev) or `S3CompatibleDocumentStorage` (`boto3` path-style addressing for Supabase Storage in production). Rolls back storage writes if the database transaction fails.

### AI Land Assistant Routing (`ai_assistant_service.py`)
- **Stage 1 (Unit Math)**: Deterministic regex calculator converts Acres, Cents, Hectares, Sq. Ft, Sq. Meters, Grounds, and Ares without LLM calls.
- **Stage 2 (Privacy Guard)**: If user asks about their own parcels, uploaded documents, status, or notifications, queries only their scoped database rows locally and marks `external_ai_received_private_data = False`, skipping Gemini entirely.
- **Stage 3 (Gemini + Offline RAG)**: Non-private queries retrieve up to 3 relevant sources from the 7-entry verified TN/India corpus (`ai_knowledge_base.py`). If `GEMINI_API_KEY` is configured and `AI_EXTERNAL_ENABLED=true`, queries `gemini-3.5-flash-lite`; any error, non-200 status, or timeout falls back automatically to structured Offline RAG output in English or Tamil.

---

## 6. Database Architecture

![Database Architecture Diagram](architecture/database-architecture.png)

The schema spans **24 tables** across **6 Alembic migrations (`0001`–`0006`)**, organized into four domains: Identity & Governance (`5` tables), Parcels & Verification (`5` tables), Document & OCR Pipeline (`8` tables), and Spatial Analysis & AI Memory (`6` tables). All `PostGIS` geometry columns use `SRID 4326` with `GIST` indexes created in migrations `0005` and `0006`. See [`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md) for the complete table reference.
