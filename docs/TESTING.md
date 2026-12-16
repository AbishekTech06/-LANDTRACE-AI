# Testing Strategy & Suites — LandTrace AI

This document describes only tests verified directly in `backend/tests/` and `frontend/src/test/`.

---

## 1. Automated Test Inventory

### Backend (`pytest`, `6` Test Files — `24` Test Cases)
Configured in `backend/pyproject.toml` (`testpaths = ["tests"]`, `pythonpath = ["."]`, `asyncio_mode = "auto"`; `backend/tests/conftest.py` resets DB state and clears settings cache around every test):

| Test File | Cases | Verified Scope |
|---|---|---|
| `test_phase01_foundation.py` | 5 | SQLite fallback when PostgreSQL is unreachable, fail-closed error when `ALLOW_SQLITE_FALLBACK=false`, PostGIS DDL compilation, `/api/v1/health` and `/api/v1/parcels` roundtrip, unencoded `@` normalization in `DATABASE_URL` |
| `test_phase02_auth.py` | 5 | Alembic `upgrade`/`downgrade` cycle, role-governed registration (`citizen` enforcement), login + rotated refresh token + logout + profile update, forgot/reset password flow, RBAC enforcement & admin approval |
| `test_phase03_dashboards.py` | 3 | Phase 03 Alembic tables, citizen data isolation & document attachment workflow, role permissions & officer/admin workflows |
| `test_phase04_document_intelligence.py` | 4 | Phase 04 Alembic tables, storage path-traversal & magic-byte/structure validation, PDF & raster OCR extraction + classification + missing-dependency warning, comparison/duplicate/risk/privacy & human review |
| `test_phase05_gis_intelligence.py` | 3 | Phase 05 Alembic tables & indexes, dynamic UTM projected area & self-intersection validation, GeoJSON export + document-parcel matching ambiguity + history & analytics |
| `test_phase06_security_ai_spatial_merge.py` | 4 | Security headers + upload/download/delete + sliding-window rate limits, GIS Workbench tools + GeoJSON import + non-destructive record duplicate merge, AI privacy isolation + unit conversion + RAG, Gemini graceful fallback + Supabase S3 path-style config |

### Frontend (`vitest`, `7` Test Files — `23` Test Cases)
Configured in `frontend/vite.config.ts` (`environment: "jsdom"`, `setupFiles: "./src/test/setup.ts"`, `fileParallelism: false`):

| Test File | Cases | Verified Scope |
|---|---|---|
| `designSystem.test.tsx` | 4 | `StatusPill` PostGIS/fallback rendering, WKT-to-SVG normalization, `Badge` & `KpiTile`, Telemetry vs. Design System workbench tab switch |
| `phase02Auth.test.tsx` | 4 | Landing page & interactive pipeline tabs, Login validation & password toggle, registration & officer notice, 2-step Forgot Password flow |
| `phase03Dashboards.test.tsx` | 4 | Citizen Command Center & Portfolio + `/admin` block, Officer Verification decision flow, Admin Control Center + audit logs, GIS Explorer & Land Analytics |
| `phase04DocumentIntelligence.test.tsx` | 3 | Document Upload & OCR Extraction Workspace, Multi-Document Comparison, Officer Human Verification & Report Viewer |
| `phase05GisIntelligence.test.tsx` | 2 | GIS Intelligence spatial validation + ambiguity preservation + history + risk submit, Land Analytics KPIs + filters + Export Summary |
| `phase06Modules.test.tsx` | 3 | Land Records + floating AI Assistant launcher, AI Assistant question submission & source cards, Notifications & Profile Settings |
| `redesignedWorkspace.test.tsx` | 3 | 9-step How It Works guide + OCR non-legal notice, zero-fake-data empty states across Portfolio/GIS/Analytics, Spatial Workbench WKT validation & UTM area calculation |

---

## 2. How to Run Tests Locally

### Backend Test Suite
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
```
Last verified run result (before documentation-only additions): **`24 passed` (`30` warnings)**.

### Frontend TypeScript Check, Unit Suite & Production Build
```powershell
cd frontend
npx tsc -b
npm test -- --run
npm run build
```
Last verified run results:
- `npx tsc -b`: **`0` TypeScript errors**
- `npm test -- --run`: **`Test Files 7 passed (7)`, `Tests 23 passed (23)`**
- `npm run build`: **Passed** (`2047` Vite modules transformed)

---

## 3. Browser & Live Production Verification Scope

- **Local Responsive & Functional QA**: `21/21` Playwright end-to-end checks passed against the local Docker stack across viewports `1440x900`, `1366x768`, `768x1024`, and `390x844` (`0` console errors, `0` failed requests, `0` broken images, `0` horizontal overflows).
- **Live Vercel & Render Verification (`https://landtrace-ai.vercel.app`)**:
  - Verified `/api/v1/health` returns `200 OK` (`PostgreSQL` + `PostGIS 3.3.7`, `fallback_active: false`, `environment: "production"`).
  - Verified public & auth routes (`/`, `/how-it-works`, `/login`, `/register`, `/forgot-password`) on desktop (`1440x900`) and mobile (`390x844`) with zero layout overflow or app console errors.
  - Verified all citizen-accessible workspace routes read-only without mutating live production records (`/dashboard`, `/citizen`, `/land-records`, `/documents/upload`, `/gis-map`, `/analytics`, `/workbench`, `/assistant`, `/notifications`, `/profile`).
