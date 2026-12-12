# LandTrace AI — Zero-Cost (₹0) Free Deployment Guide

This guide documents a production-safe **₹0 free-tier architecture** compatible with LandTrace AI's **PostGIS + Durable S3 Document Storage + Multilingual OCR + Privacy-First AI** requirements.

> [!IMPORTANT]
> Never use SQLite in production (PostGIS spatial indexes are required), never store uploaded land documents on Render's ephemeral local container filesystem (`STORAGE_BACKEND=s3` is mandatory on Render Free), and never commit secrets (`.env`, `backend/.env`) to Git.

---

## 1. Provider Compatibility Matrix & Audit Summary

| Layer | Provider | Official Free Plan | Audited Compatibility Fixes Applied |
|---|---|---|---|
| **Frontend (React + Vite)** | **Vercel Hobby** (`frontend/vercel.json`) | Free global CDN + automatic HTTPS + SPA routing | `vercel.json` handles SPA rewrites (`/ -> /index.html`) and strict browser security headers (`nosniff`, `DENY`, `Referrer-Policy`). `VITE_API_BASE_URL` routes API calls to Render. |
| **Backend (FastAPI + PostGIS + OCR)** | **Render Free Web Service** (`render.yaml`, `backend/Dockerfile`) | Free Docker Web Service (`750 hours/mo`) | `Dockerfile` installs `tesseract-ocr` (`tam`, `eng`, `hin`), `libgeos-c1v5`, runs `alembic upgrade head` at boot, and binds `--port ${PORT:-8000}` for Render's runtime `$PORT`. |
| **Database (PostgreSQL + PostGIS)** | **Supabase Free Plan** | PostgreSQL 16 + PostGIS (`500 MB` DB cap) | Render Free outbound traffic uses **IPv4**, whereas Supabase direct `db.<ref>.supabase.co` is **IPv6-only** — use Supabase's **IPv4 Session Pooler URI** (`aws-0-<region>.pooler.supabase.com:5432`) with `?sslmode=require`. |
| **Durable Document Storage** | **Supabase Storage** (S3-compatible endpoint) | `1 GB` object storage + `5 GB/mo` egress, **no card required** | `S3CompatibleDocumentStorage` enforces `Config(s3={"addressing_style": "path"})` whenever `S3_ENDPOINT_URL` is set, preventing virtual-hosted DNS failures with Supabase Storage S3. |
| **AI Land Assistant** | **Google Gemini API (Free Tier)** + **Offline TN/India RAG** | Free via `GEMINI_API_KEY` (no card required); Offline RAG works with zero external keys | Configured with free-tier `gemini-3.5-flash-lite` cleanly behind `backend/.env` / Render secret env vars; private records stay 100% local and `429`/network errors fall back seamlessly to Offline RAG. |

---

## 2. Environment Variables Classification

### A. Vercel Frontend (`frontend` root directory)
| Variable | Classification | Required Value |
|---|---|---|
| `VITE_API_BASE_URL` | Required Non-Secret Config | `https://<your-render-service>.onrender.com` |
| `VITE_APP_TITLE` | Optional Non-Secret Config | `LandTrace AI` |

*(Never place `GEMINI_API_KEY`, `JWT_SECRET_KEY`, `DATABASE_URL`, or `S3_SECRET_ACCESS_KEY` in Vercel or any `VITE_*` variable.)*

### B. Render Backend (`render.yaml`) — Mandatory Secrets (`sync: false` in Render Dashboard)
| Secret Variable | Purpose | Generation / Source |
|---|---|---|
| `DATABASE_URL` | Supabase PostgreSQL + PostGIS connection string | IPv4 Session Pooler URI with `?sslmode=require` (`postgresql+psycopg://...`) |
| `JWT_SECRET_KEY` | HS256 JWT signing secret (`>= 32` chars enforced in `production`) | Generate 64+ random characters cleanly in PowerShell/Python `secrets.token_urlsafe(48)` |
| `S3_ACCESS_KEY_ID` | Supabase Storage S3 Access Key ID | Generated under Supabase Dashboard → Storage Settings → S3 Access Keys |
| `S3_SECRET_ACCESS_KEY` | Supabase Storage S3 Secret Access Key | Generated alongside S3 Access Key ID |

### C. Render Backend — Required Non-Secret Production Config
| Variable | Value in `render.yaml` / Render Dashboard | Purpose |
|---|---|---|
| `APP_ENV` | `production` | Enables strict `JWT_SECRET_KEY` validation and suppresses `dev_reset_token` from `/forgot-password` responses |
| `ALLOW_SQLITE_FALLBACK` | `"false"` | Fails closed if PostgreSQL/PostGIS is unreachable |
| `ENABLE_DEMO_SEEDING` | `"false"` | Guarantees zero synthetic/demo records appear in production |
| `CORS_ORIGINS` | `https://<your-vercel-app>.vercel.app` | Exact frontend origin (never `*` because `allow_credentials=True` is set) |
| `STORAGE_BACKEND` | `s3` | Required durable object storage instead of Render's ephemeral disk |
| `S3_BUCKET` | `landtrace-documents` | Private bucket name created in Supabase Storage |
| `S3_ENDPOINT_URL` | `https://<project-ref>.supabase.co/storage/v1/s3` | Supabase S3 endpoint |
| `S3_REGION` | `ap-south-1` (match your Supabase project region) | Signing region |
| `S3_KEY_PREFIX` | `documents` | Object key namespace prefix |
| `RATE_LIMIT_ENABLED` | `"true"` | In-memory endpoint throttling on auth, upload, and AI routes |

### D. Render Backend — Optional Keys & Tuning
| Variable | Default | Notes |
|---|---|---|
| `GEMINI_API_KEY` | Unset (optional) | Google AI Studio free-tier key. If omitted, disabled, or quota-exhausted (`429`), LandTrace AI automatically uses Offline TN/India RAG. |
| `AI_EXTERNAL_ENABLED` | `"true"` | Set `"false"` at any time to force 100% offline RAG even if `GEMINI_API_KEY` is present |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Supported free-tier Flash Lite text model (`maxOutputTokens: 1200`) |
| `OCR_DEFAULT_LANGUAGES` | `tam+eng+hin` | Languages installed via `tesseract-ocr-*` in `backend/Dockerfile` |
| `MAX_UPLOAD_SIZE_BYTES` | `15728640` (15 MB) | Keep `<= 15 MB` to stay well inside Render Free's `512 MB` RAM envelope |

---

## 3. Supabase PostgreSQL + PostGIS Setup

1. Create a free Supabase project (choose **South Asia / Mumbai `ap-south-1`** or **Singapore `ap-southeast-1`** near your Render region) with **no billing card**.
2. Open **SQL Editor** in Supabase and run:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   SELECT PostGIS_Version();
   ```
3. Open **Connect → Connection String → Session pooler** (IPv4-compatible, port `5432` or `6543` depending on Supabase Pooler; prefer Session Pooler port `5432` for Alembic DDL + prepared statements).
4. Format for SQLAlchemy (`psycopg` v3 driver):
   ```text
   postgresql+psycopg://postgres.<project-ref>:<URL_ENCODED_PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
   ```
   *(Direct `db.<project-ref>.supabase.co` is IPv6-only on Free tier and will time out from Render Free's IPv4 network.)*

---

## 4. Durable Supabase Storage Setup

1. In Supabase Dashboard → **Storage**, create a **Private** bucket named `landtrace-documents` (keep public access OFF).
2. Navigate to **Project Settings → Storage → S3 Access Keys** and generate an S3 key pair (`S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`).
3. Configure Render env vars:
   - `STORAGE_BACKEND=s3`
   - `S3_BUCKET=landtrace-documents`
   - `S3_ENDPOINT_URL=https://<project-ref>.supabase.co/storage/v1/s3`
   - `S3_REGION=<your-supabase-region>` (e.g., `ap-south-1`)
4. `backend/app/services/document_storage_service.py` automatically uses `Config(s3={"addressing_style": "path"})`, streaming size caps, magic-byte signature validation, and SHA-256 verification.

---

## 5. Migrations, Backups & Restore Procedures

- **Automatic Schema Migrations:** `backend/Dockerfile` executes `alembic upgrade head` before starting `uvicorn` (`0001` through `0006` migrations, including `pg_trgm`/spatial indexes and AI/duplicate tables). Because Supabase Free does not retain automatic backups or Point-in-Time Recovery (PITR), always back up before schema upgrades.
- **Backup Local Docker DB or Remote Supabase DB:**
  ```powershell
  # Remote Supabase PostgreSQL backup (generates timestamped .sql + SHA-256)
  .\scripts\backup_database.ps1 -ExternalDatabaseUrl "postgresql://postgres.<project-ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require"
  ```
- **Restore Backup (Local Container or Remote Supabase via `psql`):**
  ```powershell
  .\scripts\restore_database.ps1 -BackupFile .\backups\landtrace_backup_<timestamp>.sql
  ```

---

## 6. Security, CORS, JWT & Auth Readiness Checklist

- **JWT Secret Guardrail:** `Settings.validate_production_secret` rejects startup when `APP_ENV=production` and `JWT_SECRET_KEY` is shorter than 32 characters.
- **CORS:** Strict origin allowlist (`CORS_ORIGINS`), explicit HTTP methods/headers (`Authorization`, `Content-Type`, `Accept`, `X-Requested-With`), never wildcard `*`.
- **Security Headers:** Both FastAPI (`main.py`) and Vercel (`frontend/vercel.json`) emit `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Password Reset Limitation in Production:** In `APP_ENV=production`, `/api/v1/auth/forgot-password` stores the reset token hash in PostgreSQL and sets `dev_reset_token = null` (so tokens are never leaked over HTTP). Because no SMTP provider is configured yet, self-service email password resets require adding an SMTP/transactional email provider before public user launch.

---

## 7. Honest Free-Tier Limitations

- **Render Free Web Service:** Sleeps after **15 minutes** of inactivity; the first wake-up request takes **30–50 seconds**. Disk is ephemeral (all local container files reset on restart/deploy). Hard **512 MB RAM** limit means very high-DPI multi-page PDFs during Tesseract/RapidOCR can trigger OOM if concurrency spikes.
- **Supabase Free Plan:** Max **2 active projects**. **500 MB** database storage, **1 GB** Storage bucket, **5 GB** egress/month (no automatic billing charges; hard cap). Projects **auto-pause after 7 days** of zero DB/API activity (data remains intact and requires manual 1-click resume in Supabase Dashboard). Zero scheduled backups or PITR.
- **Vercel Hobby Plan:** Strictly for **personal / non-commercial** projects. **100 GB** Fast Data Transfer / month.
- **Google Gemini Developer API Free Tier:** Project-scoped rate limits (~5–15 RPM / daily RPD cap depending on `gemini-3.5-flash-lite` tier quotas). Google notes free-tier prompts may be logged to improve services outside EEA/UK — therefore **LandTrace AI never sends private user database records, uploaded OCR documents, or personal holdings to Gemini**, and automatically falls back to Offline RAG on `429`/timeout.

---

## 8. Safest Way to Test Officer & Administrator Accounts Without Weakening Production Security

LandTrace AI intentionally enforces strict governance in `auth_service.register_user`: self-registration (`POST /api/v1/auth/register`) **always** creates a `citizen` role (marking requested `revenue_officer`/`administrator` accounts as `pending_verification`), and `ENABLE_DEMO_SEEDING=false` prevents default passwords in production.

To safely bootstrap and test Officer/Admin roles in staging or production without disabling RBAC or adding backdoors:

1. **Create a Citizen account normally via the `/register` UI** (e.g., `qa.admin@<your-domain>` requesting `administrator`, using a unique strong password).
2. **Bootstrap ONLY the first Administrator out-of-band** via authenticated PostgreSQL SQL Editor (Supabase) or one-off Render Shell command — verify email matches exactly:
   ```sql
   UPDATE users
   SET role = 'administrator', verification_status = 'verified'
   WHERE email = 'qa.admin@<your-domain>';
   ```
3. **Log in as that Administrator at `/login`** and use `/admin` (**Administrator Control Center** → `PATCH /api/v1/admin/users/{id}/role`) to approve a separate registered test Officer account (`qa.officer@<your-domain>` → `revenue_officer`, `verified`). Every role change writes an immutable `AuditLog` record.
4. **Post-Test Hygiene:** After verifying `/officer` and `/admin` workflows, deactivate (`is_active = false`) or downgrade temporary QA accounts in `/admin` instead of sharing admin credentials or turning on `ENABLE_DEMO_SEEDING`.

---

## 9. Step-by-Step Deployment Checklist (When Approved)

1. Confirm local `backend pytest`, `frontend tsc -b`, `vite build`, and `vitest run` all pass on clean Git working tree; verify `git status` does not include `.env`, `backend/.env`, `backups/`, or `D:\_repair_cache`.
2. Create Supabase project → run `CREATE EXTENSION IF NOT EXISTS postgis;` → copy IPv4 **Session Pooler** URI.
3. Create private Supabase Storage bucket `landtrace-documents` → create S3 Access Key ID + Secret.
4. Deploy **Render Blueprint** from `render.yaml` → populate all `sync: false` secrets (`DATABASE_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS`, `S3_*`, optional `GEMINI_API_KEY`).
5. Deploy **Vercel Hobby** pointing at Root Directory `frontend` with `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`, then update `CORS_ORIGINS` on Render to match your exact `https://<app>.vercel.app` URL.
6. Verify `GET https://<render-url>/api/v1/health` returns `backend: "postgresql"`, `postgis_enabled: true`, and test login + S3 document upload/download + AI Assistant (`en` & `ta`) + Citizen/Officer/Admin RBAC.
7. Run a verified baseline backup with `scripts/backup_database.ps1`.
