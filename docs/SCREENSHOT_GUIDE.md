# Screenshot & Visual Capture Guide — LandTrace AI

All screenshots in [`docs/screenshots/`](screenshots/) were captured directly from the live production deployment at **https://landtrace-ai.vercel.app** (`commit 9d38b51`) without modifying any production records or inventing demo data.

---

## 1. Capture Policy & Privacy Protection

- **Genuine Production Captures Only**: No synthetic mockups or fabricated records were used. Unpopulated tables and maps display their genuine production empty states (`parcel_count: 0`, `0` uploaded documents).
- **Personal Information Redaction**: Authenticated views were captured during a read-only `CITIZEN` session (`Delhi/Chennai` sample account). Account name, initials badge, email address, and mobile number strings were masked cleanly with neutral gray pills prior to committing images to `docs/screenshots/` so zero personal data or session credentials appear in the repository.
- **Public & Mobile Viewports**: Public/authentication routes were captured cleanly via headless Chromium (`1440×900` desktop and `390×844` mobile) directly against `https://landtrace-ai.vercel.app`.

---

## 2. Screenshot Inventory

| File | Route | Viewport | Description |
|---|---|---|---|
| [`01_landing_page.png`](screenshots/01_landing_page.png) | `/` | `1440×900` | Public landing hero with interactive PostGIS/OCR/Workbench preview and workspace highlights |
| [`02_login.png`](screenshots/02_login.png) | `/login` | `1440×900` | Split-panel cadastral sign-in interface with Argon2id + JWT security indicators |
| [`03_registration.png`](screenshots/03_registration.png) | `/register` | `1440×900` | Role-aware account creation (Citizen / Officer / Administrator) with State/District dropdowns |
| [`04_how_it_works.png`](screenshots/04_how_it_works.png) | `/how-it-works` | `1440×900` | Interactive 9-step user workflow guide and non-legal OCR ownership notice |
| [`05_citizen_dashboard.png`](screenshots/05_citizen_dashboard.png) | `/dashboard` | `1802×914` | Citizen Command Center showing live PostgreSQL/PostGIS `3.3.7` telemetry and quick actions |
| [`06_citizen_portfolio.png`](screenshots/06_citizen_portfolio.png) | `/citizen` | `1920×842` | Citizen Land Portfolio & Provenance search, KPI summary cards, and account panel |
| [`07_land_records.png`](screenshots/07_land_records.png) | `/land-records` | `1802×914` | Searchable Land Records directory with duplicate scan trigger and status filters |
| [`08_document_upload.png`](screenshots/08_document_upload.png) | `/documents/upload` | `1802×914` | Document Intelligence workspace showing all 9 sub-modules, drag-and-drop uploader, and workflow disclaimer |
| [`09_gis_explorer.png`](screenshots/09_gis_explorer.png) | `/gis-map` | `1802×914` | GIS Explorer displaying interactive OpenStreetMap basemap, parcel/overlay filters, and `0`-parcel live state |
| [`10_analytics.png`](screenshots/10_analytics.png) | `/analytics` | `1802×914` | Land Intelligence Analytics dashboard with district/village/date filters, KPI tiles, and export buttons |
| [`11_spatial_workbench.png`](screenshots/11_spatial_workbench.png) | `/workbench` | `1802×914` | Spatial Workbench tabs (`Boundary & Area Check`, `GeoJSON Import`, `Distance`, `Point-in-Polygon`, `Parcel Overlap`, `Document Matcher`) |
| [`12_ai_assistant.png`](screenshots/12_ai_assistant.png) | `/assistant` | `1802×914` | Bilingual EN/Tamil AI Land Assistant with curated official sources sidebar and prompt composer |
| [`13_notifications.png`](screenshots/13_notifications.png) | `/notifications` | `1802×914` | Alert log with category pills (`Document OCR`, `Verification`, `Spatial`, `System`) and unread toggle |
| [`14_profile_settings.png`](screenshots/14_profile_settings.png) | `/profile` | `1802×914` | User Profile & Settings, jurisdiction selectors, session token rotation, and AI language switcher |
| [`15_mobile_landing.png`](screenshots/15_mobile_landing.png) | `/` | `390×844` | Responsive mobile rendering of the landing page with zero horizontal overflow |
| [`16_mobile_login.png`](screenshots/16_mobile_login.png) | `/login` | `390×844` | Responsive mobile rendering of the authentication card |

---

## 3. Role-Restricted & Unpopulated Views (Omitted Intentionally)

To avoid modifying production records, uploading synthetic test files, or bypassing role-based authentication in production, the following routes do not have live production screenshots captured here:

- **Revenue Officer Workspace (`/officer`)** & **Administrator Control Center (`/admin`, `/design-system`)**: Protected by RBAC (`revenue_officer` / `administrator`), whereas live browser verification ran under an unprivileged `citizen` account. Both workspaces are covered by automated frontend/backend tests (`phase03Dashboards.test.tsx`, `test_phase03_dashboards.py`).
- **Populated OCR, Comparison, Duplicate & Risk Sub-Tabs (`/documents/ocr`, `/documents/classification`, `/documents/compare`, `/documents/duplicates`, `/documents/risk`, `/documents/review`, `/documents/report`)**: Require uploaded citizen PDF/image documents; omitted rather than uploading test documents to live production Supabase Storage.
