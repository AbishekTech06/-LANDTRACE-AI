# Technology Stack — LandTrace AI

Every technology listed below is directly verified in `frontend/package.json`, `backend/requirements.txt`, `backend/Dockerfile`, `docker-compose.yml`, `render.yaml`, and `frontend/vercel.json`.

---

## 1. Frontend Technologies

| Technology | Version / Spec | Purpose & Verified Responsibility |
|---|---|---|
| **React** | `^18.3.1` | Component-based single-page application (SPA) across 27 client routes |
| **TypeScript** | `~5.6.2` | Compile-time static typing (`tsc -b`) across API payloads, auth context, and UI components |
| **Vite** | `^6.0.1` | Fast bundler and dev server with `/api` proxy (`VITE_API_PROXY_TARGET`) and `VITE_API_BASE_URL` build injection |
| **React Router DOM** | `^6.28.0` | Client-side routing and `ProtectedRoute` / `RoleDashboardRouter` RBAC enforcement |
| **Tailwind CSS** | `^3.4.15` | Utility styling paired with custom design-system CSS tokens (`tokens.css`, `components.css`, `preflight: false`) |
| **Leaflet** | `^1.9.4` | Interactive cadastral map rendering GeoJSON parcel boundaries over OpenStreetMap tiles in GIS Explorer & Spatial Workbench |
| **Recharts** | `^2.13.3` | Responsive SVG charts on the Land Analytics dashboard driven directly by `/api/v1/gis/analytics` |
| **Framer Motion** | `^11.11.17` | UI transitions and layout motion |
| **Lucide React** | `^0.460.0` | Consistent vector iconography across navigation, KPI cards, and toolbars |
| **Vitest + Testing Library** | `^2.1.5` / `^16.0.1` / `jsdom ^25.0.1` | Automated component, routing, and regression testing (`7` test files, `23` tests) |

---

## 2. Backend Technologies

| Technology | Version / Spec | Purpose & Verified Responsibility |
|---|---|---|
| **Python** | `>=3.11` (`python:3.11-slim`) | Core backend runtime |
| **FastAPI** | `>=0.115.0,<1.0.0` | Async/sync REST API framework with OpenAPI (`/docs`) across 12 v1 routers |
| **Uvicorn** | `>=0.32.0,<1.0.0` | ASGI HTTP server bound to `0.0.0.0:${PORT:-8000}` |
| **Pydantic & Pydantic Settings** | `>=2.9.0` / `>=2.6.0` | Request/response schema validation, email validation, and `.env` typed configuration |
| **python-multipart** | `>=0.0.12,<1.0.0` | Multipart file upload streaming (`POST /api/v1/documents/upload`) |
| **httpx** | `>=0.27.2,<1.0.0` | Async HTTP client used for optional Google Gemini Developer API calls (`ai_timeout_seconds=20`) |
| **boto3** | `>=1.35.0,<2.0.0` | S3-compatible object storage client configured with `addressing_style="path"` for Supabase Storage |

---

## 3. Database & Geospatial Technologies

| Technology | Version / Spec | Purpose & Verified Responsibility |
|---|---|---|
| **PostgreSQL** | `16` (`postgis/postgis:16-3.4-alpine` locally; Supabase PostgreSQL in prod) | Primary ACID relational store across 24 tables |
| **PostGIS** | `3.3.7` (Supabase prod) / `3.4` (Docker dev) | Spatial indexing (`GIST`), geometry validity (`ST_IsValid`), overlap detection (`ST_Overlaps`), containment (`ST_Covers`), projected area (`ST_Area`/`ST_Transform`), and distance (`ST_Distance`) |
| **SQLAlchemy** | `>=2.0.35,<3.0.0` | ORM models (`backend/app/models/`) and `GeoGeometry` dual-dialect `TypeDecorator` |
| **GeoAlchemy2** | `>=0.15.2,<1.0.0` | `Geometry(geometry_type='GEOMETRY', srid=4326)` column binding on PostgreSQL/PostGIS |
| **Alembic** | `>=1.14.0,<2.0.0` | Versioned database schema migrations (`0001` through `0006`) executed on container startup |
| **psycopg[binary]** | `>=3.2.0,<4.0.0` | PostgreSQL v3 DBAPI driver supporting Supabase IPv4 Session Pooler (`?sslmode=require`) |
| **Shapely + PyProj** | `>=2.0.6` / `>=3.6.0` | WKT/GeoJSON parsing, geometry validation, dynamic UTM EPSG zone projection, and geodesic calculations (serving both validation and SQLite fallback mode) |

---

## 4. Document Processing, OCR & AI Technologies

| Technology | Version / Spec | Purpose & Verified Responsibility |
|---|---|---|
| **PyMuPDF (`pymupdf` / `fitz`)** | `>=1.24.0,<2.0.0` | Structural PDF validation, native Unicode text extraction (`>= 15` chars threshold), and 200-DPI raster rendering |
| **OpenCV Headless + Pillow** | `>=4.10.0` / `>=10.4.0` | EXIF orientation transpose, bicubic upscaling, bilateral denoising, CLAHE contrast enhancement, Otsu `minAreaRect` deskewing, and image integrity verification |
| **Tesseract OCR + `pytesseract`** | `tesseract-ocr` (`tam`, `eng`, `hin`) / `>=0.3.13` | Primary multilingual OCR engine with word-level confidence reporting (`OCR_DEFAULT_LANGUAGES=tam+eng+hin`) |
| **RapidOCR (`rapidocr-onnxruntime`)** | `>=1.4.0,<2.0.0` | Automatic ONNX OCR fallback when Tesseract binary is unavailable in the host environment |
| **Google Gemini Developer API** | `gemini-3.5-flash-lite` (configurable) | Optional free-tier LLM for general EN/Tamil governance questions; bypassed automatically for personal record queries or errors (`429`/timeout) |
| **Offline RAG Knowledge Base** | Internal Python (`ai_knowledge_base.py`) | Deterministic keyword-scored retrieval across 7 verified Tamil Nadu / India land references plus exact area unit converter |

---

## 5. Authentication, Security, Cloud & DevOps

| Layer | Technology | Responsibility |
|---|---|---|
| **Password Security** | `argon2-cffi` (`>=23.1.0,<26.0.0`) | Argon2id password hashing (`time_cost=2, memory_cost=65536, parallelism=2`) |
| **Session Tokens** | `PyJWT` (`>=2.9.0,<3.0.0`) | `HS256` 15-minute access JWTs + SHA-256 rotated DB-backed refresh tokens |
| **Frontend Hosting** | **Vercel Hobby** (`frontend/vercel.json`) | Global HTTPS static delivery, SPA rewrites (`/(.*) -> /index.html`), security headers |
| **Backend Hosting** | **Render Free Web Service** (`render.yaml`) | Managed Docker build & deployment (`python:3.11-slim` + `tesseract-ocr-*` + `libgeos-c1v5`) |
| **Cloud Database & Object Store** | **Supabase** | Hosted PostgreSQL + PostGIS (IPv4 Session Pooler) & private S3-compatible `landtrace-documents` bucket |
| **Local Orchestration** | **Docker & Docker Compose** | Local multi-container stack (`landtrace-postgis`, `landtrace-backend`, `landtrace-frontend`) + PowerShell backup/restore scripts |
| **Backend QA** | `pytest` / `pytest-asyncio` | Integration & unit suite (`6` test modules covering Phases 01–06) |
