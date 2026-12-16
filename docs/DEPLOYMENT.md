# Deployment Guide — LandTrace AI

This guide covers both **Local Docker Compose** development and the verified **Zero-Cost Cloud Architecture** (**Vercel Hobby** + **Render Free Docker** + **Supabase PostgreSQL/PostGIS & Storage**). See [`FREE_DEPLOYMENT_GUIDE.md`](FREE_DEPLOYMENT_GUIDE.md) for the complete zero-cost checklist and free-tier operational notes.

![System Architecture Diagram](architecture/system-architecture.png)

---

## 1. Local Deployment (Docker Compose)

1. Copy `.env.example` to `.env` (never commit `.env` or `backend/.env` to Git):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Build and start PostgreSQL/PostGIS (`postgis/postgis:16-3.4-alpine`), FastAPI backend (`8000`), and Vite frontend (`5173`):
   ```powershell
   docker compose up -d --build
   ```
3. Verify container health:
   - Frontend: `http://localhost:5173`
   - Backend Swagger UI: `http://localhost:8000/docs`
   - Health endpoint: `http://localhost:8000/api/v1/health`

*(Note: `docker-compose.yml` configures `ALLOW_SQLITE_FALLBACK=false` and `ENABLE_DEMO_SEEDING=false` inside the backend container so local Compose always connects to PostGIS with zero seeded demo records.)*

---

## 2. Production Cloud Architecture

| Tier | Provider & Config File | Production Target | Notes |
|---|---|---|---|
| **Frontend** | Vercel Hobby (`frontend/vercel.json`) | `https://landtrace-ai.vercel.app` | Root directory `frontend`, preset `Vite`, `VITE_API_BASE_URL=https://landtrace-ai-backend.onrender.com` |
| **Backend** | Render Free (`render.yaml`, `backend/Dockerfile`) | `https://landtrace-ai-backend.onrender.com` | Singapore region Docker web service running `alembic upgrade head && uvicorn app.main:app` |
| **Database** | Supabase Free (PostgreSQL + PostGIS 3.3.7) | Session Pooler `:5432` (`?sslmode=require`) | Requires IPv4 Session Pooler URI (`postgres.<ref>@aws-...pooler.supabase.com:5432`) for Render Free |
| **Storage** | Supabase Storage (`STORAGE_BACKEND=s3`) | Private bucket `landtrace-documents` | `boto3` path-style S3 addressing via `S3_ENDPOINT_URL` |

---

## 3. Environment Variables Reference (Placeholders Only)

### Frontend (Vercel / `frontend/.env.example`)
| Variable | Purpose | Placeholder / Example |
|---|---|---|
| `VITE_API_BASE_URL` | Backend origin called by browser API client | `https://<your-render-service>.onrender.com` |
| `VITE_APP_TITLE` | Frontend env template title | `LandTrace AI` |
| `VITE_API_PROXY_TARGET` | Local Vite dev `/api` proxy target only | `http://localhost:8000` |

### Backend (Render Dashboard Secrets / `backend/.env`)
| Variable | Classification | Placeholder / Production Value |
|---|---|---|
| `APP_ENV` | Config | `production` |
| `ALLOW_SQLITE_FALLBACK` | Config | `false` |
| `ENABLE_DEMO_SEEDING` | Config | `false` |
| `DATABASE_URL` | **Secret** | `postgresql+psycopg://postgres.<project_ref>:<URL_ENCODED_PASSWORD>@<region>.pooler.supabase.com:5432/postgres?sslmode=require` |
| `JWT_SECRET_KEY` | **Secret** (`>= 32 chars`) | `<CRYPTO_RANDOM_64_CHAR_SECRET>` |
| `CORS_ORIGINS` | Config | `https://<your-vercel-domain>.vercel.app` |
| `STORAGE_BACKEND` | Config | `s3` (or `local` for local disk dev) |
| `S3_BUCKET` | Config | `<private-bucket-name>` |
| `S3_ENDPOINT_URL` | Config | `https://<project_ref>.supabase.co/storage/v1/s3` |
| `S3_REGION` | Config | `<supabase-region>` (e.g. `ap-south-1`) |
| `S3_KEY_PREFIX` | Config | `documents` |
| `S3_ACCESS_KEY_ID` | **Secret** | `<SUPABASE_S3_ACCESS_KEY_ID>` |
| `S3_SECRET_ACCESS_KEY` | **Secret** | `<SUPABASE_S3_SECRET_ACCESS_KEY>` |
| `OCR_DEFAULT_LANGUAGES` | Config | `tam+eng+hin` |
| `RATE_LIMIT_ENABLED` | Config | `true` |
| `AI_EXTERNAL_ENABLED` | Config | `true` (set `false` to force 100% offline RAG) |
| `GEMINI_MODEL` | Config | `gemini-3.5-flash-lite` |
| `GEMINI_API_KEY` | **Optional Secret** | `<GOOGLE_AI_STUDIO_KEY>` |

*(URL encoding tip: special characters such as `@` inside `DATABASE_URL` passwords must be URL-encoded as `%40`; `backend/app/db/session.py` also normalizes unencoded `@` characters in PostgreSQL password segments.)*

---

## 4. Database Backups & Restores

Use the verified PowerShell helpers in `scripts/`:

```powershell
# Backup local Docker PostGIS container or remote Supabase PostgreSQL (emits .sql + SHA-256)
.\scripts\backup_database.ps1
.\scripts\backup_database.ps1 -ExternalDatabaseUrl "<POSTGRESQL_SESSION_POOLER_URI>"

# Restore into local Docker container (prompts for interactive 'RESTORE' confirmation)
.\scripts\restore_database.ps1 -BackupFile .\backups\landtrace_backup_<timestamp>.sql
```

---

## 5. Free-Tier Constraints

- **Render Free**: Sleeps after 15 minutes of inactivity (30–50s cold start), 512 MB RAM ceiling, ephemeral container disk (`STORAGE_BACKEND=s3` required).
- **Supabase Free**: 500 MB DB cap, 1 GB object storage, 5 GB egress/month, auto-pauses after 7 days of inactivity, no automatic PITR backups.
- **No SMTP Provider Yet**: In `APP_ENV=production`, password reset tokens are stored in PostgreSQL without HTTP exposure (`dev_reset_token = null`); outbound email delivery requires integrating an SMTP/transactional provider later.
