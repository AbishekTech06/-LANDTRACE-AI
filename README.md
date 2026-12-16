<div align="center">

# LandTrace AI

### AI-Powered Geospatial Land Intelligence, Multilingual Document OCR & Cadastral Verification Platform

[![Live App](https://img.shields.io/badge/Frontend-Vercel%20Live-059669?style=flat-square&logo=vercel)](https://landtrace-ai.vercel.app)
[![Backend API](https://img.shields.io/badge/API-FastAPI%20v0.6.0-0284c7?style=flat-square&logo=fastapi)](https://landtrace-ai-backend.onrender.com/docs)
[![PostgreSQL + PostGIS](https://img.shields.io/badge/Database-PostgreSQL%20%2B%20PostGIS%203.3.7-336791?style=flat-square&logo=postgresql)](docs/DATABASE_SCHEMA.md)
[![Frontend Tests](https://img.shields.io/badge/Vitest-23%20Tests%20Across%207%20Suites-16a34a?style=flat-square)](docs/TESTING.md)
[![Backend Tests](https://img.shields.io/badge/Pytest-24%20Tests%20Across%206%20Suites-16a34a?style=flat-square)](docs/TESTING.md)

[Live Website](https://landtrace-ai.vercel.app) · [Swagger API Docs](https://landtrace-ai-backend.onrender.com/docs) · [Architecture](docs/ARCHITECTURE.md) · [API Reference](docs/API_DOCUMENTATION.md) · [Deployment Guide](docs/DEPLOYMENT.md)

</div>

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement & Proposed Solution](#2-problem-statement--proposed-solution)
3. [Target Users & Role Governance](#3-target-users--role-governance)
4. [Implemented Features](#4-implemented-features)
5. [Application Screenshots](#5-application-screenshots)
6. [System Architecture & Diagrams](#6-system-architecture--diagrams)
7. [Application Workflow](#7-application-workflow)
8. [Technology Stack](#8-technology-stack)
9. [AI, OCR & GIS Processing Pipelines](#9-ai-ocr--gis-processing-pipelines)
10. [Authentication & Security Controls](#10-authentication--security-controls)
11. [Local Installation & Execution](#11-local-installation--execution)
12. [Environment Variables Reference](#12-environment-variables-reference)
13. [API & Database Documentation](#13-api--database-documentation)
14. [Testing & Quality Verification](#14-testing--quality-verification)
15. [Project Folder Structure](#15-project-folder-structure)
16. [Honest Limitations & Future Enhancements](#16-honest-limitations--future-enhancements)
17. [Contributing & Repository Notes](#17-contributing--repository-notes)

---

## 1. Project Overview

**LandTrace AI** (`v0.6.0`) is a full-stack geospatial land intelligence and citizen record platform built with **React 18 + TypeScript + Vite**, **Python FastAPI**, and **PostgreSQL + PostGIS** (with automatic local SQLite fallback for offline development). It provides landowners, revenue officers, and system administrators with unified tools to:

- Register land holdings with `EPSG:4326` (`SRID 4326`) boundary polygons.
- Upload land deeds and revenue extracts (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.tiff`, `.tif`) for OpenCV preprocessing and **Tesseract (`tam+eng+hin`) / RapidOCR** text and structured field extraction.
- Visually explore boundaries on an interactive **Leaflet** map, compute dynamic **UTM projected areas**, detect cross-parcel overlaps, run point-in-polygon and GeoJSON import/export tools, and review explainable risk indicators.
- Resolve suspected duplicate documents and duplicate land records non-destructively via human review (`archived_merged` preservation).
- Consult an **English & Tamil AI Land Assistant** backed by local private record isolation, a deterministic area converter, 7 curated Tamil Nadu / India governance sources, and optional `gemini-3.5-flash-lite` with automatic Offline RAG fallback.

> [!NOTE]
> LandTrace AI assists citizen record organization, spatial validation, and preliminary review only. OCR extractions, automated risk scores, and AI Assistant responses **do not grant statutory land ownership** or replace official verification by Revenue / Survey / Sub-Registrar authorities.

Deep-dive guide: [`docs/PROJECT_OVERVIEW.md`](docs/PROJECT_OVERVIEW.md)

---

## 2. Problem Statement & Proposed Solution

| Operational Challenge | LandTrace AI Solution |
|---|---|
| Paper Patta/Chitta scans and deeds are skewed, low-contrast, and bilingual (`Tamil + English + Hindi`) | PyMuPDF Unicode extraction (or 200-DPI raster rendering) + OpenCV EXIF/upscale/bilateral/CLAHE/deskew preprocessing + Tesseract (`tam+eng+hin`) with RapidOCR ONNX fallback |
| OCR mistakes or missing text can mislead reviewers if treated as legal truth | Editable 12-field human verification workspace preserving `original_ocr_value`, per-page confidence scores, and explicit non-legal disclaimers |
| Overlapping polygons, self-intersections, and declared-acreage mismatches go unseen in flat tables | PostGIS (`ST_IsValid`, `ST_Overlaps`, `ST_Covers`, `ST_Distance`) and Shapely/PyProj dynamic UTM validation flagging `> 15%` area variances and `> 1.0 m²` overlaps |
| Duplicate uploads and duplicate survey filings clutter registries | Pairwise SHA-256 + `SequenceMatcher` document matching and safe record merge workflow archiving secondary records (`archived_merged`) without deleting audit trails |
| Sending private property records to external LLMs risks data leakage | Strict privacy router answering personal parcel/document questions strictly inside backend PostgreSQL (`external_ai_received_private_data = false`), restricting Gemini/Offline RAG to general guidance |

---

## 3. Target Users & Role Governance

- **Citizen (`citizen`)**: Registers parcels, uploads deeds/extracts, edits OCR fields, explores GIS Explorer & Spatial Workbench tools, scans own records for duplicates, and uses the bilingual AI Assistant. Self-registration strictly assigns `citizen`.
- **Revenue Officer (`revenue_officer`)**: Claims pending citizen `VerificationRequest`s (`OfficerAssignment`), audits document comparisons, spatial overlaps, and risk indicators, resolves duplicate matches, and records `approve` / `reject` / `request_correction` decisions. Requires Administrator approval upon registration.
- **Administrator (`administrator`)**: Approves pending Officer/Admin role requests (`PATCH /api/v1/admin/users/{id}/authorization`), monitors user accounts and platform telemetry, deletes uploaded documents if needed, and audits immutable `audit_logs`.

---

## 4. Implemented Features

<details>
<summary>Complete verified module inventory across 27 frontend routes and 12 FastAPI routers (click to expand)</summary>

- **Public & Onboarding**: Landing workspace showcase (`/`), Role-aware registration (`/register`), Argon2id + JWT Sign In (`/login`), 2-step token reset (`/forgot-password`), and 9-step **How It Works** guide (`/how-it-works`).
- **Role Dashboards**: Citizen Command Center (`/dashboard`), Citizen Land Portfolio & Provenance (`/citizen`), Revenue Officer Verification Queue (`/officer`), Administrator Control Center (`/admin`), and Design System Telemetry Workbench (`/design-system`).
- **Land Records & Duplicate Merge (`/land-records`)**: Survey/district/village/status search, duplicate candidate scanning (`POST /api/v1/records/duplicates/scan`), and human-approved merge (`confirm_distinct`, `dismiss`, `merge_into_primary`).
- **Document Intelligence (`/documents/*`)**: Multi-file Upload Center, Job Processing Monitor, Side-by-Side OCR Workspace & Inline Binary Preview, Document Classification, 2–6 Document Comparison Matrix, Pairwise Duplicate Detection, Risk Analysis, Human Verification Workspace, and Verification Report / Download / Delete.
- **GIS & Spatial Tools**: Interactive GIS Explorer (`/gis-map`), server-aggregated Land Analytics with CSV/JSON export (`/analytics`), and 6-tab Spatial Workbench (`/workbench` — boundary validation, GeoJSON import, distance calculation, point-in-polygon, polygon intersection, and ambiguity-preserving document-to-parcel matching).
- **AI Assistant, Alerts & Settings**: Bilingual EN/Tamil AI Assistant (`/assistant` + floating widget), persistent Notification Alert Log (`/notifications`), and Profile & Language Settings (`/profile`).

</details>

Full feature reference: [`docs/FEATURES.md`](docs/FEATURES.md)

---

## 5. Application Screenshots

All screenshots below were captured directly from the live production deployment at **https://landtrace-ai.vercel.app** (`commit 9d38b51`), showing real system telemetry and genuine production empty states where user records are absent. Personal account identifiers in authenticated citizen views were masked cleanly for privacy. See [`docs/SCREENSHOT_GUIDE.md`](docs/SCREENSHOT_GUIDE.md) for the complete index and omitted role-restricted views (`/officer`, `/admin`).

### Public Onboarding & Authentication

| Landing Page (`/`) | Sign In (`/login`) |
|---|---|
| ![Landing Page](docs/screenshots/01_landing_page.png) | ![Login Page](docs/screenshots/02_login.png) |

| Role-Aware Registration (`/register`) | 9-Step How It Works (`/how-it-works`) |
|---|---|
| ![Registration Page](docs/screenshots/03_registration.png) | ![How It Works](docs/screenshots/04_how_it_works.png) |

### Citizen Workspace, Records & Document Intelligence

| Citizen Command Center (`/dashboard`) | Citizen Portfolio (`/citizen`) |
|---|---|
| ![Citizen Dashboard](docs/screenshots/05_citizen_dashboard.png) | ![Citizen Portfolio](docs/screenshots/06_citizen_portfolio.png) |

| Land Records & Duplicate Scan (`/land-records`) | Document Intelligence Upload (`/documents/upload`) |
|---|---|
| ![Land Records](docs/screenshots/07_land_records.png) | ![Document Upload](docs/screenshots/08_document_upload.png) |

### GIS Mapping, Spatial Workbench & Analytics

| GIS Explorer (`/gis-map`) | Land Intelligence Analytics (`/analytics`) |
|---|---|
| ![GIS Explorer](docs/screenshots/09_gis_explorer.png) | ![Land Analytics](docs/screenshots/10_analytics.png) |

| Spatial Workbench (`/workbench`) | Bilingual AI Land Assistant (`/assistant`) |
|---|---|
| ![Spatial Workbench](docs/screenshots/11_spatial_workbench.png) | ![AI Assistant](docs/screenshots/12_ai_assistant.png) |

### Support, Settings & Mobile Responsiveness

| Notifications (`/notifications`) | Profile & Settings (`/profile`) |
|---|---|
| ![Notifications](docs/screenshots/13_notifications.png) | ![Profile & Settings](docs/screenshots/14_profile_settings.png) |

| Mobile Landing (`390×844`) | Mobile Sign In (`390×844`) |
|---|---|
| ![Mobile Landing](docs/screenshots/15_mobile_landing.png) | ![Mobile Login](docs/screenshots/16_mobile_login.png) |

---

## 6. System Architecture & Diagrams

LandTrace AI separates static edge delivery on **Vercel**, containerized API/OCR/GIS compute on **Render**, and ACID spatial + S3 object persistence on **Supabase**.

### High-Level System Architecture

![System Architecture](docs/architecture/system-architecture.png)

### End-to-End Application & Governance Workflow

![Application Workflow](docs/architecture/application-workflow.png)

Architecture deep-dive: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

---

## 7. Application Workflow

1. **Register & Sign In**: Create a Citizen account (or request Officer/Admin verification), authenticate with Argon2id + HS256 JWT + rotated refresh tokens.
2. **Submit Parcel Metadata & Geometry**: Record survey numbers, taluk/village hierarchy, acreage, and `EPSG:4326` WKT polygons, creating a linked `VerificationRequest`.
3. **Upload & Inspect Documents**: Stream validated PDF/image deeds (`<= 15 MB`) into `LocalDocumentStorage` or Supabase S3 (`landtrace-documents`), compute SHA-256 hashes, run OpenCV + Tesseract/RapidOCR, and review/edit the 12 extracted fields.
4. **Analyze Spatial Geometry & Duplicates**: Run PostGIS/Shapely boundary validation, UTM area comparison, cross-parcel overlap checks, GeoJSON import/export, and human-reviewed duplicate record merging.
5. **Officer Decision & Bilingual AI Guidance**: Revenue Officers verify evidence and record decisions; citizens query local holdings or Tamil Nadu / India land laws in English or Tamil.

Detailed walkthrough: [`docs/HOW_IT_WORKS.md`](docs/HOW_IT_WORKS.md)

---

## 8. Technology Stack

| Layer | Technologies Used |
|---|---|
| **Frontend** | React `18.3.1`, TypeScript `~5.6.2`, Vite `6.0.1`, React Router `6.28.0`, Tailwind CSS `3.4.15`, Leaflet `1.9.4`, Recharts `2.13.3`, Framer Motion `11.11.17`, Lucide React `0.460.0` |
| **Backend API** | Python `3.11+`, FastAPI, Uvicorn, Pydantic v2 & `pydantic-settings`, `python-multipart`, `httpx`, `boto3` |
| **Database & GIS** | PostgreSQL `16`, PostGIS `3.3.7` / `3.4`, SQLAlchemy `2.0`, GeoAlchemy2 `0.15`, Alembic `1.14`, `psycopg[binary]`, Shapely `2.0`, PyProj `3.6`, SQLite fallback (`WAL`) |
| **Document OCR & AI** | PyMuPDF (`fitz`), OpenCV Headless, Pillow, Tesseract OCR (`tam+eng+hin` via `pytesseract`), RapidOCR (`rapidocr-onnxruntime`), Google Gemini API (`gemini-3.5-flash-lite`), Offline 7-source RAG |
| **Auth & Security** | `argon2-cffi`, `PyJWT` (`HS256`), SHA-256 token digests, CORS allowlist, security headers middleware, per-worker sliding rate limiter |
| **Cloud & Tooling** | Vercel Hobby (`frontend/vercel.json`), Render Free Docker (`render.yaml`), Supabase PostgreSQL + S3 Storage, Docker Compose, Vitest, Pytest |

Full breakdown: [`docs/TECH_STACK.md`](docs/TECH_STACK.md)

---

## 9. AI, OCR & GIS Processing Pipelines

![AI Document Processing & Privacy Architecture](docs/architecture/ai-document-processing.png)

- **Multilingual OCR Engine Priority**: Extracts native Unicode text from PDFs when present (`>= 15` characters via PyMuPDF); otherwise renders PDFs at `200 DPI`, preprocesses raster images with OpenCV (EXIF transpose, upscaling, bilateral denoise, CLAHE, Otsu affine deskew), and runs `Tesseract` (`tam+eng+hin`) or `RapidOCR` ONNX fallback.
- **Privacy-Scoped AI Land Assistant**: Personal data queries (`"my parcels"`, `"my documents"`) never reach Gemini — they execute locally against PostgreSQL and set `external_ai_received_private_data = false`. General queries use `gemini-3.5-flash-lite` or automatic Offline RAG fallback over 7 curated TN/India governance entries (`eservices.tn.gov.in`, `tnreginet.gov.in`, `dolr.gov.in`).
- **Dual Spatial Engine**: Uses native PostGIS spatial queries when running on PostgreSQL+PostGIS, and equivalent Shapely + PyProj dynamic UTM / WGS84 geodesic math in local fallback mode.

---

## 10. Authentication & Security Controls

- **Password Storage**: Argon2id (`time_cost=2, memory_cost=65536, parallelism=2`).
- **Session Rotation & Reuse Revocation**: 15-minute access JWT + single-use SHA-256 hashed refresh tokens; presenting a revoked token invalidates all active sessions for that user.
- **Role Governance**: Officer/Admin signups remain `pending_verification` until Administrator approval; self-demotion/deactivation is blocked.
- **Upload & Header Safety**: 15 MB stream cap, extension + magic-byte + structural PDF/image checks, path-traversal guards, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `CORS_ORIGINS`.

Security specification: [`docs/SECURITY.md`](docs/SECURITY.md)

---

## 11. Local Installation & Execution

### Option A — Docker Compose (Recommended Full Stack with PostGIS 16/3.4)

```powershell
git clone https://github.com/AbishekTech06/-LANDTRACE-AI.git
cd LandTraceAI
Copy-Item .env.example .env
docker compose up -d --build
```

- Frontend: `http://localhost:5173`
- Backend API & Swagger UI: `http://localhost:8000` · `http://localhost:8000/docs`
- PostgreSQL + PostGIS: `localhost:5432` (`landtrace`)

### Option B — Manual Local Development

#### Backend (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
*(If local PostgreSQL is stopped and `ALLOW_SQLITE_FALLBACK=true` is set in `.env`, the backend falls back automatically to `./data/landtrace_fallback.db`.)*

#### Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev
```

Deployment & cloud instructions: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) and [`docs/FREE_DEPLOYMENT_GUIDE.md`](docs/FREE_DEPLOYMENT_GUIDE.md)

---

## 12. Environment Variables Reference

> [!IMPORTANT]
> Never commit `.env`, `backend/.env`, `frontend/.env.production` secrets, database dumps, or API keys. Replace all angle-bracket placeholders below with your own values.

| Scope | Variable | Example / Placeholder | Notes |
|---|---|---|---|
| **Backend (Required Prod)** | `DATABASE_URL` | `postgresql+psycopg://postgres.<ref>:<URL_ENCODED_PW>@<region>.pooler.supabase.com:5432/postgres?sslmode=require` | IPv4 Session Pooler URI on Render; URL-encode `@` as `%40` |
| **Backend (Required Prod)** | `JWT_SECRET_KEY` | `<CRYPTO_RANDOM_64_CHAR_SECRET>` | Startup enforces `len >= 32` when `APP_ENV=production` |
| **Backend** | `APP_ENV` / `ALLOW_SQLITE_FALLBACK` / `ENABLE_DEMO_SEEDING` | `production` / `false` / `false` | Fail-closed PostGIS & zero synthetic data in production |
| **Backend** | `CORS_ORIGINS` | `https://<your-vercel-app>.vercel.app` | Exact origin allowlist (`allow_credentials=True`) |
| **Backend (Storage)** | `STORAGE_BACKEND` / `S3_BUCKET` / `S3_ENDPOINT_URL` / `S3_REGION` | `s3` / `landtrace-documents` / `https://<ref>.supabase.co/storage/v1/s3` / `ap-south-1` | Uses `local` (`LOCAL_STORAGE_DIR`) in local Docker dev |
| **Backend (S3 Secrets)** | `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | `<SUPABASE_S3_KEY_ID>` / `<SUPABASE_S3_SECRET>` | Supabase Storage Settings → S3 Access Keys |
| **Backend (OCR & AI)** | `OCR_DEFAULT_LANGUAGES` / `GEMINI_MODEL` / `GEMINI_API_KEY` | `tam+eng+hin` / `gemini-3.5-flash-lite` / `<OPTIONAL_GEMINI_KEY>` | AI falls back cleanly to Offline RAG if key is unset |
| **Frontend (Vercel)** | `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com` | Leave unset/empty locally to proxy `/api` via Vite |
| **Frontend (Local Dev)** | `VITE_API_PROXY_TARGET` | `http://localhost:8000` | Docker Compose sets `http://backend:8000` |

---

## 13. API & Database Documentation

![Database Architecture](docs/architecture/database-architecture.png)

- **API Reference ([`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md))**: Covers all routes across `/api/v1/health`, `/auth`, `/users`, `/citizen`, `/records`, `/officer`, `/admin`, `/documents`, `/gis`, `/ai`, `/notifications`, and `/parcels`.
- **Database Schema ([`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md))**: Documents all **24 tables**, foreign-key cascades, `GeoGeometry(GEOMETRY, 4326)` spatial columns, GIST indexes, and Alembic revisions `0001` through `0006`.

---

## 14. Testing & Quality Verification

```powershell
# Backend test suite (from backend/)
.\.venv\Scripts\python.exe -m pytest -q

# Frontend TypeScript check, Vitest suite, and Vite production build (from frontend/)
npx tsc -b
npm test -- --run
npm run build
```

- **Backend**: `6` test files, `24` test cases passed (`test_phase01_foundation.py` through `test_phase06_security_ai_spatial_merge.py`).
- **Frontend**: `7` test files, `23` test cases passed (`designSystem.test.tsx` through `redesignedWorkspace.test.tsx`), `0` TypeScript errors.
- **Browser & Live Production Audit**: Verified locally (`21/21` Playwright checks) and against live `https://landtrace-ai.vercel.app` + `https://landtrace-ai-backend.onrender.com/api/v1/health` (desktop `1440×900` and mobile `390×844`).

Full test details: [`docs/TESTING.md`](docs/TESTING.md)

---

## 15. Project Folder Structure

```text
LandTraceAI/
├── backend/
│   ├── alembic/                  # Revisions 0001..0006 + Alembic env
│   ├── app/
│   │   ├── api/v1/               # 12 FastAPI v1 domain routers + deps
│   │   ├── core/                 # config.py, security.py, rate_limit.py, logging.py
│   │   ├── db/                   # session.py (PG+PostGIS / SQLite), types.py, init_db.py
│   │   ├── models/               # 10 SQLAlchemy / GeoAlchemy2 modules (24 tables)
│   │   ├── schemas/              # Pydantic v2 request/response contracts
│   │   ├── services/             # OCR, extraction, classification, GIS, S3, AI & RAG services
│   │   └── main.py               # FastAPI app bootstrap, CORS & SecurityHeadersMiddleware
│   ├── tests/                    # 6 pytest suites (24 tests) + conftest.py
│   ├── Dockerfile                # python:3.11-slim + tesseract-ocr (tam/eng/hin) + libgeos-c1v5
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/           # assistant, dashboard, design-system, documents, geospatial, onboarding
│   │   ├── context/              # AuthContext.tsx (memory access token + refresh rotation)
│   │   ├── data/                 # indianRegions.ts
│   │   ├── hooks/                # useDocumentCatalog.ts
│   │   ├── layouts/              # AppShell.tsx, DashboardShell.tsx
│   │   ├── lib/                  # wktPreview.ts
│   │   ├── pages/                # 16 top-level pages + 9 pages/documents/* workspaces
│   │   ├── services/             # api.ts typed HTTP client
│   │   ├── styles/               # tokens.css, globals.css, components.css
│   │   ├── test/                 # 7 Vitest suites (23 tests)
│   │   └── App.tsx               # 27 client routes + RBAC guards
│   ├── Dockerfile
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json               # SPA rewrite & browser security headers
│   └── vite.config.ts
├── docs/
│   ├── architecture/             # 4 architecture PNG diagrams
│   ├── screenshots/              # 16 live Vercel captures (desktop + mobile, PII-redacted)
│   ├── API_DOCUMENTATION.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── DEPLOYMENT.md
│   ├── FEATURES.md
│   ├── FREE_DEPLOYMENT_GUIDE.md
│   ├── HOW_IT_WORKS.md
│   ├── PROJECT_OVERVIEW.md
│   ├── SCREENSHOT_GUIDE.md
│   ├── SECURITY.md
│   ├── TECH_STACK.md
│   └── TESTING.md
├── infra/postgres/               # init-postgis.sql extension bootstrap
├── scripts/                      # backup_database.ps1, restore_database.ps1
├── .env.example
├── .gitignore
├── docker-compose.yml
├── render.yaml
└── README.md
```

---

## 16. Honest Limitations & Future Enhancements

### Current Limitations
- **No SMTP Provider Yet**: In `APP_ENV=production`, password reset tokens are generated and hashed server-side without returning tokens over HTTP (`dev_reset_token = null`); automated email delivery requires configuring an SMTP or transactional email provider.
- **In-Memory Rate Limiter**: `core/rate_limit.py` maintains sliding-window counters per backend worker process rather than a shared Redis store.
- **Full-Byte Document Reads**: `document_storage_service.py` reads document bytes into memory during upload hashing, OCR processing, preview, and download (constrained cleanly by `MAX_UPLOAD_SIZE_BYTES = 15 MB`).
- **RapidOCR Language Scope**: When `tesseract-ocr` is unavailable on a host, fallback `RapidOCR` runs Latin/CJK ONNX models and flags a missing Tesseract warning for Tamil/Devanagari traineddata.
- **Free-Tier Hosting Constraints**: Render Free sleeps after 15 minutes of inactivity (30–50s cold start) with a 512 MB RAM ceiling; Supabase Free auto-pauses after 7 days of inactivity and has no automatic PITR backups.

### Future Enhancements
- Integrate an authenticated SMTP / transactional email service for production password-reset links and officer notifications.
- Back rate limiting and asynchronous OCR document jobs with Redis + background workers to handle high-DPI batch PDFs smoothly beyond single-container limits.
- Add semantic vector search alongside official Tamil Nadu / India revenue circulars once expanded regional datasets are onboarded.

---

## 17. Contributing & Repository Notes

1. Fork or branch off `main`, keep `.env` / `backend/.env` / `.sql` backups untracked, and add unit coverage under `backend/tests/` or `frontend/src/test/`.
2. Run `pytest`, `npx tsc -b`, `npm test -- --run`, and `npm run build` before opening a pull request.
3. **License Status**: No open-source `LICENSE` file is currently present in the repository; all rights remain with the repository author unless a formal license file is added.
