<div align="center">

<img src="docs/assets/landtrace-banner.jpg" alt="LandTrace AI — Geospatial Land Intelligence Platform Banner" width="100%" />

# LandTrace AI

**Full-Stack Geospatial Land Intelligence, Multilingual Document OCR & Cadastral Verification Platform**

*Digitizing land records, validating parcel geometry with PostGIS, detecting duplicates non-destructively, and delivering privacy-first English & Tamil AI guidance.*

<br />

[![Live Application](https://img.shields.io/badge/Live%20Demo-Vercel-059669?style=for-the-badge&logo=vercel&logoColor=white)](https://landtrace-ai.vercel.app)
[![Swagger API Docs](https://img.shields.io/badge/API-FastAPI%20%2F%20OpenAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://landtrace-ai-backend.onrender.com/docs)
[![React 18](https://img.shields.io/badge/React-18.3.1%20%2B%20TS%205.6-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](frontend/package.json)
[![PostgreSQL + PostGIS](https://img.shields.io/badge/PostGIS-3.3.7%20%2F%20PG%2016-336791?style=for-the-badge&logo=postgresql&logoColor=white)](docs/DATABASE_SCHEMA.md)
[![Pytest](https://img.shields.io/badge/Backend%20Tests-24%20Passed-16a34a?style=for-the-badge&logo=pytest&logoColor=white)](docs/TESTING.md)
[![Vitest](https://img.shields.io/badge/Frontend%20Tests-23%20Passed-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](docs/TESTING.md)

<br />

[Live Demo](https://landtrace-ai.vercel.app) · [Swagger API Docs](https://landtrace-ai-backend.onrender.com/docs) · [Architecture](docs/ARCHITECTURE.md) · [API Reference](docs/API_DOCUMENTATION.md) · [Database Schema](docs/DATABASE_SCHEMA.md) · [Deployment Guide](docs/DEPLOYMENT.md)

</div>

---

## Table of Contents

- [Project Overview](#project-overview)
- [The Problem](#the-problem)
- [Proposed Solution](#proposed-solution)
- [Implemented Features](#implemented-features)
- [Application Screenshots](#application-screenshots)
- [System Architecture](#system-architecture)
- [OCR & AI Processing Pipelines](#ocr--ai-processing-pipelines)
- [Role-Based Access Control](#role-based-access-control)
- [Technology Stack](#technology-stack)
- [Local Installation (Windows & Manual)](#local-installation-windows--manual)
- [Docker Compose Setup](#docker-compose-setup)
- [Environment Variables](#environment-variables)
- [API Documentation & Swagger](#api-documentation--swagger)
- [Database Architecture](#database-architecture)
- [Verified Testing Results](#verified-testing-results)
- [Security & Privacy Controls](#security--privacy-controls)
- [Project Folder Structure](#project-folder-structure)
- [Current Limitations](#current-limitations)
- [Future Enhancements](#future-enhancements)
- [Contributing](#contributing)
- [License](#license)

---

## Project Overview

**LandTrace AI** (Phase 06 milestone; `app_version: "0.4.0"` in [`backend/app/core/config.py`](backend/app/core/config.py)) is a production-deployed, full-stack geospatial land intelligence and citizen record platform built with **React 18 + TypeScript + Vite**, **Python FastAPI**, and **PostgreSQL + PostGIS** (with automatic local SQLite fallback for offline development).

Modeled around Indian and Tamil Nadu land administration workflows (**Patta, Chitta, Adangal, Sale Deeds, Encumbrance Certificates, and FMB sketches**), LandTrace AI combines:

- **Geospatial Parcel Management**: `EPSG:4326` (`SRID 4326`) boundary polygons, interactive Leaflet maps, dynamic UTM projected area math, and RFC 7946 GeoJSON import/export.
- **Multilingual Document Intelligence**: PyMuPDF Unicode extraction, OpenCV preprocessing, **Tesseract (`tam+eng+hin`)** with **RapidOCR** ONNX fallback, 12-field structured extraction, and human verification.
- **Non-Destructive Duplicate Detection**: Pairwise SHA-256 + similarity document matching and safe land record merging (`archived_merged`) that preserves audit trails.
- **Role-Governed Review Workflows**: Dedicated workspaces for **Citizens**, **Revenue Officers**, and **Administrators** backed by immutable `audit_logs`.
- **Privacy-First Bilingual AI Assistant**: English & Tamil assistant isolating personal records strictly inside PostgreSQL and pairing optional `gemini-3.5-flash-lite` with a deterministic 7-source Offline RAG fallback.

> [!IMPORTANT]
> **Disclaimer:** LandTrace AI supports citizen record organization, spatial validation, and preliminary review. It is **not** integrated with official government land registries, and neither OCR extractions, automated risk indicators, nor AI Assistant responses confer statutory land ownership or replace verification by Revenue, Survey, or Sub-Registrar authorities.

---

## The Problem

Land diligence and record verification commonly depend on fragmented paper scans and flat spreadsheets, introducing operational and security challenges:

| Challenge | Real-World Impact |
|---|---|
| **Unstructured bilingual scans** | Patta, Chitta, Adangal, and Sale Deed scans arrive skewed, noisy, low-contrast, and mixed across Tamil, English, and Hindi—making manual transcription slow and error-prone. |
| **Spatial & boundary blind spots** | Flat tabular records cannot detect self-intersecting polygons, cross-parcel overlaps, or discrepancies between declared acreage and projected area. |
| **Duplicate uploads & survey filings** | Repeated or slightly edited deeds clutter registries, creating conflicting entries when history is overwritten destructively. |
| **Generative AI privacy exposure** | Sending private property deeds directly to external LLM APIs risks leaking personally identifiable ownership records. |
| **Opaque automated decisions** | Unverified OCR guesses can mislead reviewers if raw model output is not separated from human-verified fields and formal audit logs. |

---

## Proposed Solution

| Problem Area | How LandTrace AI Addresses It |
|---|---|
| **Multilingual document intake** | Extracts native PDF Unicode text via PyMuPDF (`>= 15` chars threshold) or renders at `200 DPI`, preprocesses with OpenCV (EXIF transpose, upscaling, bilateral denoise, CLAHE, Otsu deskew), and runs Tesseract (`tam+eng+hin`) with RapidOCR ONNX fallback. |
| **Trustworthy human-in-the-loop review** | Pairs inline binary preview with an editable 12-field workspace preserving `original_ocr_value`, per-page confidence badges, and explicit non-legal disclaimers. |
| **Mathematical boundary validation** | Executes PostGIS spatial functions (`ST_IsValid`, `ST_Overlaps`, `ST_Covers`, `ST_Distance`) and Shapely/PyProj dynamic UTM math to flag `> 15%` area variances and `> 1.0 m²` overlaps. |
| **Safe duplicate resolution** | Detects exact SHA-256 and similarity-based duplicate documents/records and resolves record duplicates non-destructively by archiving secondary entries as `archived_merged`. |
| **Privacy-scoped AI guidance** | Routes private parcel/document queries exclusively to local PostgreSQL (`external_ai_received_private_data = false`), limiting external Gemini/Offline RAG calls to general governance guidance. |

---

## Implemented Features

All capabilities below are verified directly in `backend/app/api/v1/` (**12 FastAPI routers**) and `frontend/src/pages/` (**27 client routes**).

<details open>
<summary><strong>Public Onboarding & Role Dashboards</strong></summary>

- **Landing Workspace Showcase (`/`)**: Interactive preview of PostGIS, OCR, and Spatial Workbench capabilities alongside architecture highlights.
- **Role-Aware Auth (`/register`, `/login`, `/forgot-password`)**: Argon2id + HS256 JWT sign-in, rotated refresh tokens (7-day or 30-day Remember Me), enforced `citizen` self-registration, and SHA-256 hashed 30-minute reset tokens.
- **9-Step Onboarding Guide (`/how-it-works`)**: Explains the end-to-end verification lifecycle and non-legal OCR disclaimers.
- **Dynamic Dashboards (`/dashboard`, `/citizen`, `/officer`, `/admin`, `/design-system`)**: Separate views for Citizens (portfolio, holdings, submissions), Revenue Officers (verification queue, claim locking, decisions), and Administrators (role approvals, user directory, immutable audit logs).

</details>

<details>
<summary><strong>Document Intelligence Workspace (9 Sub-Modules under <code>/documents/*</code>)</strong></summary>

1. **Upload Center (`/documents/upload`)** — Multi-file drag-and-drop (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.tiff`, `.tif`, max `15 MB`), optional parcel linking, and immediate OCR triggering.
2. **Processing Monitor (`/documents/processing`)** — Tracks `DocumentProcessingJob` status, active OCR engine, preprocessing steps, and missing-dependency warnings.
3. **OCR Workspace (`/documents/ocr`)** — Side-by-side inline binary preview, full Unicode text, per-page confidence badges, and 12 structured extracted fields.
4. **Classification (`/documents/classification`)** — Rule-based categorization (`patta`, `chitta`, `adangal`, `sale_deed`, `encumbrance_certificate`, `fmb_sketch`, `land_tax_receipt`, `other_land_document`, `unknown_non_land`) with score explanation.
5. **Comparison Matrix (`/documents/compare`)** — Side-by-side comparison of 2–6 documents saved to `document_comparison_results`.
6. **Duplicate Detection (`/documents/duplicates`)** — Pairwise `exact_duplicate` (SHA-256), `near_duplicate` (`>= 0.78`), and `potentially_related` (`>= 0.45`) flags with officer resolution.
7. **Risk Analysis (`/documents/risk`)** — Explainable flags for low OCR confidence, missing references, unrecognized types, duplicates, and parcel variance.
8. **Human Verification (`/documents/review`)** — Editable OCR field correction (`original_ocr_value` preserved) and officer-gated `verify` / `request_correction` / `reject` actions.
9. **Verification Report (`/documents/report`)** — Consolidated JSON report, original binary download, and uploader/admin deletion.

</details>

<details>
<summary><strong>Land Records, GIS Explorer, Analytics & Spatial Workbench</strong></summary>

- **Land Records & Duplicate Merge (`/land-records`)**: District/village/status filtering, duplicate candidate scanning (`POST /api/v1/records/duplicates/scan`), and human-approved merge (`confirm_distinct`, `dismiss`, `merge_into_primary`).
- **GIS Explorer (`/gis-map`)**: Interactive Leaflet + OpenStreetMap viewer for `SRID 4326` parcel polygons, GeoJSON export, filters, risk flags, and history summaries.
- **Land Analytics (`/analytics`)**: Server-aggregated Recharts visualizations for parcel statuses, verification queues, classifications, spatial issues, district breakdowns, and monthly audit activity.
- **Spatial Workbench (`/workbench`)**: 6 interactive tools — Boundary & Area Validation, GeoJSON Import, Geodesic/UTM Distance Measurement, Point-in-Polygon (`ST_Covers` / Shapely), Polygon Intersection, and Ambiguity-Preserving Document-to-Parcel Matching (`is_ambiguous=true`).

</details>

<details>
<summary><strong>Bilingual AI Assistant, Notifications & Profile Settings</strong></summary>

- **AI Land Assistant (`/assistant` + floating drawer)**: Persistent user-scoped chat threads, English/Tamil quick prompts, deterministic Indian land area unit converter, private DB record queries, and `gemini-3.5-flash-lite` + 7-source Offline RAG citations.
- **Notifications (`/notifications`)**: Paginated account alerts with single and bulk read marking.
- **Profile & Settings (`/profile`)**: Profile updates, state/district selectors, preferred AI language (`Auto` / `EN` / `தமிழ்`), and manual session token rotation.

</details>

Full feature documentation: [`docs/FEATURES.md`](docs/FEATURES.md)

---

## Application Screenshots

All screenshots below are genuine captures from the live production deployment at **[landtrace-ai.vercel.app](https://landtrace-ai.vercel.app)** with personal account identifiers masked for privacy. Unpopulated views show genuine empty production states. See [`docs/SCREENSHOT_GUIDE.md`](docs/SCREENSHOT_GUIDE.md) for capture policy and intentionally omitted role-restricted routes.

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

### GIS Mapping, Spatial Workbench, Analytics & AI Assistant

| GIS Explorer (`/gis-map`) | Land Intelligence Analytics (`/analytics`) |
|---|---|
| ![GIS Explorer](docs/screenshots/09_gis_explorer.png) | ![Land Analytics](docs/screenshots/10_analytics.png) |

| Spatial Workbench (`/workbench`) | Bilingual AI Land Assistant (`/assistant`) |
|---|---|
| ![Spatial Workbench](docs/screenshots/11_spatial_workbench.png) | ![AI Assistant](docs/screenshots/12_ai_assistant.png) |

### Notifications, Settings & Mobile Responsiveness

| Notifications (`/notifications`) | Profile & Settings (`/profile`) |
|---|---|
| ![Notifications](docs/screenshots/13_notifications.png) | ![Profile & Settings](docs/screenshots/14_profile_settings.png) |

| Mobile Landing (`390×844`) | Mobile Sign In (`390×844`) |
|---|---|
| ![Mobile Landing](docs/screenshots/15_mobile_landing.png) | ![Mobile Login](docs/screenshots/16_mobile_login.png) |

---

## System Architecture

LandTrace AI separates static edge delivery (**Vercel**), containerized API/OCR/GIS compute (**Render Docker**), and relational spatial + S3 object storage (**Supabase**).

```mermaid
flowchart LR
    U[Citizen / Officer / Admin] --> FE[React 18 + Vite\nVercel Edge]
    FE -->|HTTPS + Bearer JWT| API[FastAPI Backend\nRender Docker]
    API --> AUTH[Argon2id + HS256 JWT\nRate Limiter & Audit Logs]
    API --> OCR[PyMuPDF + OpenCV\nTesseract / RapidOCR]
    API --> GIS[PostGIS / Shapely + PyProj\nDynamic UTM Engine]
    API --> AI[Privacy Router\nLocal DB / Gemini / Offline RAG]
    API --> DB[(PostgreSQL + PostGIS\n24 Tables · Supabase)]
    API --> S3[(Supabase S3 Storage\nlandtrace-documents)]
```

### Layer Breakdown

- **Frontend (`frontend/`)**: React 18 SPA served via Vercel (`frontend/vercel.json`) with SPA rewrites, security headers, Leaflet mapping, Recharts analytics, and typed HTTP client (`src/services/api.ts`).
- **Backend (`backend/`)**: FastAPI ASGI service (`uvicorn`) packaged in `python:3.11-slim` with `tesseract-ocr` (`tam`, `eng`, `hin`) and `libgeos-c1v5`.
- **Database (`PostgreSQL 16 + PostGIS`)**: 24 tables managed by SQLAlchemy 2.0, GeoAlchemy2, and Alembic (`0001`–`0006`). Supports automatic SQLite fallback (`WAL` mode) with Shapely/PyProj geometry validation during offline development.
- **Object Storage**: `LocalDocumentStorage` for local development and path-style `boto3` S3 storage (`landtrace-documents` on Supabase) for production.

![High-Level System Architecture](docs/architecture/system-architecture.png)

![Application & Governance Workflow](docs/architecture/application-workflow.png)

Deep-dive guide: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

---

## OCR & AI Processing Pipelines

![AI Document Processing & Privacy Architecture](docs/architecture/ai-document-processing.png)

### Document OCR Pipeline (`backend/app/services/ocr_service.py`)
1. **Validation**: Checks extension, `<= 15 MB` size cap, magic bytes, and PDF/image structural integrity.
2. **Digital Text Extraction**: Reads embedded Unicode text via PyMuPDF (`fitz`) when `>= 15` characters exist.
3. **Raster Preprocessing**: Renders scanned PDFs at `200 DPI` and applies OpenCV EXIF orientation transpose, bicubic upscaling, bilateral denoising, CLAHE contrast enhancement, and Otsu `minAreaRect` deskewing.
4. **OCR Execution**: Runs **Tesseract (`tam+eng+hin`)** with word-level confidence scores, falling back automatically to **RapidOCR (`rapidocr-onnxruntime`)** if Tesseract is unavailable.
5. **Post-Processing**: Extracts 12 structured land fields, classifies document type, computes SHA-256 + similarity duplicates, and flags explainable risk indicators.

### Privacy-First Bilingual AI Router (`backend/app/services/ai_assistant_service.py`)
- **Personal Account Queries** (`"my parcels"`, `"my documents"`): Answered strictly against local PostgreSQL records with `external_ai_received_private_data = false`.
- **Area Conversions**: Handled deterministically without external API calls.
- **General Governance Queries**: Answered via optional **Google Gemini (`gemini-3.5-flash-lite`)** or automatic **Offline RAG** fallback over 7 curated Tamil Nadu / India reference entries (`eservices.tn.gov.in`, `tnreginet.gov.in`, `dolr.gov.in`).

---

## Role-Based Access Control

| Role | Default Status on Signup | Permitted Capabilities |
|---|---|---|
| **Citizen (`citizen`)** | Active (`citizen`) | Register own parcels, upload deeds/extracts, edit OCR fields, use GIS Explorer & Spatial Workbench, scan own records for duplicates, use AI Assistant. |
| **Revenue Officer (`revenue_officer`)** | `pending_verification` | Claim unassigned `VerificationRequest`s, audit document comparisons/overlaps/risk flags, resolve document duplicates, record `approve` / `reject` / `request_correction` decisions. |
| **Administrator (`administrator`)** | `pending_verification` | Approve/reject Officer & Admin accounts, manage user directory (self-demotion/deactivation blocked), delete uploaded documents if required, inspect immutable `audit_logs`. |

---

## Technology Stack

Versions below are verified directly against [`frontend/package.json`](frontend/package.json) and [`backend/requirements.txt`](backend/requirements.txt).

| Layer | Technologies & Verified Versions |
|---|---|
| **Frontend** | React `^18.3.1`, TypeScript `~5.6.2`, Vite `^6.0.1`, React Router DOM `^6.28.0`, Tailwind CSS `^3.4.15`, Leaflet `^1.9.4`, Three.js `^0.187.0`, Recharts `^2.13.3`, Framer Motion `^11.11.17`, Lucide React `^0.460.0` |
| **Backend** | Python `>=3.11` (`python:3.11-slim`), FastAPI `>=0.115.0,<1.0.0`, Uvicorn `>=0.32.0,<1.0.0`, Pydantic `>=2.9.0,<3.0.0`, `pydantic-settings >=2.6.0,<3.0.0`, `python-multipart >=0.0.12,<1.0.0`, `httpx >=0.27.2,<1.0.0`, `boto3 >=1.35.0,<2.0.0` |
| **Database & GIS** | PostgreSQL `16`, PostGIS `3.3.7` (Supabase prod) / `3.4` (Docker dev), SQLAlchemy `>=2.0.35,<3.0.0`, GeoAlchemy2 `>=0.15.2,<1.0.0`, Alembic `>=1.14.0,<2.0.0`, `psycopg[binary] >=3.2.0,<4.0.0`, Shapely `>=2.0.6,<3.0.0`, PyProj `>=3.6.0,<4.0.0` |
| **OCR & AI** | PyMuPDF `>=1.24.0,<2.0.0`, OpenCV Headless `>=4.10.0,<5.0.0`, Pillow `>=10.4.0,<12.0.0`, `pytesseract >=0.3.13,<1.0.0` (`tam+eng+hin`), `rapidocr-onnxruntime >=1.4.0,<2.0.0`, Google Gemini (`gemini-3.5-flash-lite`), Offline 7-source RAG |
| **Security** | `argon2-cffi >=23.1.0,<26.0.0`, `PyJWT >=2.9.0,<3.0.0` (`HS256`), SHA-256 token digests, CORS allowlist, security headers middleware, per-worker sliding rate limiter |
| **Testing & DevOps** | Pytest `>=8.3.3,<9.0.0`, `pytest-asyncio >=0.24.0,<1.0.0`, Vitest `^2.1.5`, Testing Library React `^16.0.1`, jsdom `^25.0.1`, Docker Compose, Vercel, Render, Supabase |

Full stack reference: [`docs/TECH_STACK.md`](docs/TECH_STACK.md)

---

## Local Installation (Windows & Manual)

### Prerequisites
- Python `3.11+`
- Node.js `20+` and npm
- Git
- *(Optional for native PostGIS)* PostgreSQL `16` with PostGIS `3.4`, or Docker Desktop
- *(Optional for local Tamil/Hindi/English OCR)* Tesseract OCR with `tam`, `eng`, `hin` traineddata

### 1. Clone the Repository
```powershell
git clone https://github.com/AbishekTech06/-LANDTRACE-AI.git
cd -LANDTRACE-AI
Copy-Item .env.example .env
```

### 2. Backend Setup (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
> If PostgreSQL is unavailable locally and `ALLOW_SQLITE_FALLBACK=true` is set in `.env`, the backend automatically falls back to `./data/landtrace_fallback.db`.

### 3. Frontend Setup (`frontend/`)
Open a new PowerShell window:
```powershell
cd frontend
npm install
npm run dev
```
Access the app at `http://localhost:5173` and Swagger UI at `http://localhost:8000/docs`.

---

## Docker Compose Setup

Recommended for running the full stack locally with PostgreSQL `16` + PostGIS `3.4`:

```powershell
git clone https://github.com/AbishekTech06/-LANDTRACE-AI.git
cd -LANDTRACE-AI
Copy-Item .env.example .env
docker compose up -d --build
```

| Service | Container | Local URL / Port |
|---|---|---|
| Frontend | `landtrace-frontend` | `http://localhost:5173` |
| Backend API & Swagger | `landtrace-backend` | `http://localhost:8000` · `http://localhost:8000/docs` |
| PostgreSQL + PostGIS | `landtrace-postgis` | `localhost:5432` (`landtrace`) |

To stop containers without deleting database volumes:
```powershell
docker compose down
```

Deployment guides: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) and [`docs/FREE_DEPLOYMENT_GUIDE.md`](docs/FREE_DEPLOYMENT_GUIDE.md)

---

## Environment Variables

> [!WARNING]
> Never commit `.env`, API keys, database passwords, or `.sql` backups. Replace every `<PLACEHOLDER>` below with your own values.

| Scope | Variable | Example / Placeholder | Purpose |
|---|---|---|---|
| Backend (Prod) | `DATABASE_URL` | `postgresql+psycopg://postgres.<ref>:<URL_ENCODED_PW>@<region>.pooler.supabase.com:5432/postgres?sslmode=require` | IPv4 Session Pooler URI (URL-encode `@` as `%40`) |
| Backend (Prod) | `JWT_SECRET_KEY` | `<CRYPTO_RANDOM_SECRET_MIN_32_CHARS>` | Startup enforces `len >= 32` when `APP_ENV=production` |
| Backend | `APP_ENV` / `ALLOW_SQLITE_FALLBACK` / `ENABLE_DEMO_SEEDING` | `production` / `false` / `false` | Fail-closed PostGIS & zero synthetic data in prod |
| Backend | `CORS_ORIGINS` | `https://<your-vercel-app>.vercel.app` | Exact origin allowlist (`allow_credentials=True`) |
| Backend (Storage) | `STORAGE_BACKEND` / `S3_BUCKET` / `S3_ENDPOINT_URL` / `S3_REGION` | `s3` / `landtrace-documents` / `https://<ref>.supabase.co/storage/v1/s3` / `ap-south-1` | Uses `local` (`LOCAL_STORAGE_DIR`) in local dev |
| Backend (S3 Auth) | `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | `<SUPABASE_S3_KEY_ID>` / `<SUPABASE_S3_SECRET>` | Supabase Storage S3 credentials |
| Backend (OCR/AI) | `OCR_DEFAULT_LANGUAGES` / `GEMINI_MODEL` / `GEMINI_API_KEY` | `tam+eng+hin` / `gemini-3.5-flash-lite` / `<OPTIONAL_GEMINI_KEY>` | Falls back to Offline RAG when key is unset |
| Frontend (Prod) | `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com` | Leave empty locally to use Vite `/api` proxy |
| Frontend (Dev) | `VITE_API_PROXY_TARGET` | `http://localhost:8000` | Docker Compose sets `http://backend:8000` |

---

## API Documentation & Swagger

- **Live Swagger UI:** [https://landtrace-ai-backend.onrender.com/docs](https://landtrace-ai-backend.onrender.com/docs)
- **OpenAPI JSON Schema:** `/api/v1/openapi.json`
- **Full Endpoint Reference:** [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)

| Prefix | Core Endpoints | Access |
|---|---|---|
| `/` & `/api/v1/health` | Root metadata, DB connectivity, PostGIS/SQLite status & parcel count | Public |
| `/api/v1/auth` | `POST /register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password` | Public / Refresh Token |
| `/api/v1/users` | `GET/PATCH /me`, `/officer/jurisdiction`, `/admin/pending-verifications`, `PATCH /admin/{id}/role` | Authenticated / RBAC |
| `/api/v1/citizen` | `/dashboard`, `GET/POST /records`, `/records/{id}/documents`, `/applications` | Citizen (owner-scoped) |
| `/api/v1/records` | Search, `GET/PATCH /{id}`, `POST /duplicates/scan`, `/duplicates/{id}/review` | Authenticated |
| `/api/v1/officer` | `/dashboard`, `/verifications`, `/{id}/claim`, `/{id}/decision` | Officer / Admin |
| `/api/v1/admin` | `/dashboard`, `/users`, `PATCH /users/{id}/authorization`, `/audit-logs` | Admin only |
| `/api/v1/documents` | `/capabilities`, `/upload`, `/compare`, `/{id}/process`, `/extracted-data`, `/preview`, `/download`, `/duplicates`, `/risk-analysis`, `/review`, `/report` | Authenticated (uploader/RBAC) |
| `/api/v1/gis` | `/parcels`, `/parcels/geojson`, `/spatial-validation`, `/document-matching`, `/risk-indicators`, `/analytics`, `/tools/distance`, `/tools/point-in-polygon`, `/tools/intersection`, `/import/geojson` | Authenticated |
| `/api/v1/ai` | `/status`, `/sources`, `/conversations`, `POST /chat` | Authenticated |
| `/api/v1/notifications` | `GET /`, `PATCH /{id}/read`, `POST /read-all` | Authenticated |
| `/api/v1/parcels` | `GET /`, `POST /` baseline parcel records | Authenticated |

---

## Database Architecture

LandTrace AI manages **24 relational and spatial tables** across **6 Alembic migrations** (`0001` through `0006`) using SQLAlchemy 2.0 and GeoAlchemy2 (`GeoGeometry(GEOMETRY, 4326)`).

![Database Architecture Diagram](docs/architecture/database-architecture.png)

| Domain | Tables |
|---|---|
| **Identity & Governance** | `users`, `refresh_tokens`, `password_reset_tokens`, `notifications`, `audit_logs` |
| **Parcels & Verification** | `parcels`, `land_records`, `verification_requests`, `officer_assignments`, `land_record_duplicate_candidates` |
| **Document & OCR Pipeline** | `land_documents`, `document_processing_jobs`, `document_ocr_pages`, `extracted_land_fields`, `document_comparison_results`, `duplicate_matches`, `document_risk_indicators`, `document_review_history` |
| **Spatial & AI Memory** | `land_record_history`, `document_parcel_matches`, `spatial_validation_issues`, `spatial_risk_indicators`, `ai_conversations`, `ai_messages` |

Schema details: [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) · Extension bootstrap: [`infra/postgres/init-postgis.sql`](infra/postgres/init-postgis.sql) · Backup scripts: [`scripts/backup_database.ps1`](scripts/backup_database.ps1) / [`scripts/restore_database.ps1`](scripts/restore_database.ps1)

---

## Verified Testing Results

Results below come directly from the verified test suites documented in [`docs/TESTING.md`](docs/TESTING.md):

```powershell
# Backend test suite (from backend/)
.\.venv\Scripts\python.exe -m pytest -q

# Frontend type check, unit suite, and production build (from frontend/)
npx tsc -b
npm test -- --run
npm run build
```

| Verification Check | Scope | Last Verified Result |
|---|---|---|
| **Backend (`pytest`)** | 6 test suites (`test_phase01_foundation.py` .. `test_phase06_security_ai_spatial_merge.py`) | **24 passed** (`30` warnings) |
| **Frontend (`vitest`)** | 7 test suites (`designSystem.test.tsx` .. `redesignedWorkspace.test.tsx`) | **23 passed** (`7/7` files) |
| **TypeScript (`tsc -b`)** | Strict frontend type check | **0 errors** |
| **Vite Production Build** | `npm run build` | **Passed** |
| **Browser & Live QA** | Local Docker Playwright audit + live Vercel/Render health & read-only route check | **21/21 local checks passed**; live `/api/v1/health` returned `200 OK` (`PostGIS 3.3.7`) |

---

## Security & Privacy Controls

- **Password Storage**: Argon2id (`time_cost=2, memory_cost=65536, parallelism=2`).
- **Token Rotation & Reuse Revocation**: 15-minute `HS256` access JWT + single-use SHA-256 hashed refresh tokens; reusing a revoked token invalidates all active sessions for that user.
- **Role & Ownership Enforcement**: Self-registration strictly assigns `citizen`, Officer/Admin requests require Administrator approval, self-demotion/deactivation is blocked, and all private records/documents/conversations enforce owner checks.
- **Upload & HTTP Hardening**: `15 MB` streaming cap, extension + magic-byte + structural PDF/image checks, path-traversal guards, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `CORS_ORIGINS`.
- **AI Data Isolation**: Personal parcel/document queries execute strictly inside PostgreSQL and never transmit user holdings to Gemini.

Security specification: [`docs/SECURITY.md`](docs/SECURITY.md)

---

## Project Folder Structure

<details>
<summary><strong>Click to expand repository directory layout</strong></summary>

```text
LandTraceAI/
├── backend/
│   ├── alembic/                  # Migrations 0001..0006
│   ├── app/
│   │   ├── api/v1/               # 12 FastAPI v1 domain routers + deps
│   │   ├── core/                 # config.py, security.py, rate_limit.py, logging.py
│   │   ├── db/                   # session.py (PG+PostGIS / SQLite), types.py, init_db.py
│   │   ├── models/               # 10 SQLAlchemy / GeoAlchemy2 modules (24 tables)
│   │   ├── schemas/              # Pydantic v2 request/response contracts
│   │   ├── services/             # OCR, extraction, classification, GIS, S3, AI & RAG services
│   │   └── main.py               # FastAPI bootstrap, CORS & SecurityHeadersMiddleware
│   ├── tests/                    # 6 pytest suites (24 tests)
│   ├── Dockerfile                # python:3.11-slim + tesseract-ocr (tam/eng/hin) + libgeos-c1v5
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
│   ├── vercel.json               # SPA rewrite & security headers
│   └── vite.config.ts
├── docs/
│   ├── architecture/             # 4 architecture PNG diagrams
│   ├── assets/                   # README hero banner
│   ├── screenshots/              # 16 live Vercel captures (desktop + mobile, PII-redacted)
│   └── *.md                      # 12 technical documentation guides
├── infra/postgres/               # init-postgis.sql
├── scripts/                      # backup_database.ps1, restore_database.ps1
├── .env.example
├── .gitignore
├── docker-compose.yml
├── render.yaml
└── README.md
```

</details>

---

## Current Limitations

- **No Outbound SMTP Provider**: In production (`APP_ENV=production`), password-reset tokens are hashed and stored server-side without returning tokens over HTTP (`dev_reset_token = null`); automated email delivery requires configuring an SMTP or transactional email service.
- **Per-Worker Rate Limiting**: `core/rate_limit.py` tracks sliding-window counters in process memory rather than a shared Redis store.
- **In-Memory Document Reads**: `document_storage_service.py` reads document bytes into memory during upload hashing, OCR, preview, and download (bounded by `MAX_UPLOAD_SIZE_BYTES = 15 MB`).
- **RapidOCR Fallback Language Scope**: When `tesseract-ocr` is unavailable, fallback `RapidOCR` runs Latin/CJK ONNX models and surfaces a warning for Tamil/Devanagari traineddata.
- **Free-Tier Hosting Limits**: Render Free sleeps after 15 minutes idle (`30–50s` cold start, `512 MB` RAM ceiling); Supabase Free auto-pauses after 7 days idle without automatic PITR backups.

---

## Future Enhancements

- Integrate an authenticated SMTP / transactional email provider for production password-reset links and officer notifications.
- Back rate limiting and asynchronous OCR processing jobs with Redis + dedicated workers to handle large high-DPI batch PDFs.
- Expand semantic vector search over verified Tamil Nadu / India revenue circulars once additional regional datasets are onboarded.

---

## Contributing

1. Fork or branch from `main`, and keep `.env`, credentials, and `.sql` backups untracked.
2. Add or update unit tests under `backend/tests/` or `frontend/src/test/`.
3. Verify locally before opening a pull request:
   - `pytest -q` (in `backend/`)
   - `npx tsc -b && npm test -- --run && npm run build` (in `frontend/`)

---

## License

No open-source `LICENSE` file is currently present in this repository. All rights remain with the repository author unless a formal license file is added.
