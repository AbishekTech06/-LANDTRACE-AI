# LandTrace AI

Geospatial parcel intelligence, terrain change detection, and spatial provenance platform.

## Phase 01 Foundation

- **Backend**: FastAPI + Pydantic v2 + SQLAlchemy 2.0 + GeoAlchemy2
- **Database**: PostgreSQL 16 + PostGIS 3.4 primary with automatic SQLite fallback (`ALLOW_SQLITE_FALLBACK=true`)
- **Frontend**: React 18 + TypeScript + Vite + LandTrace AI Obsidian Cartographic Design System
- **Infrastructure**: Docker Compose (`postgis/postgis:16-3.4-alpine`, `backend`, `frontend`)

## Quick Start (Local Development)

### Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
```

### Docker Compose
```powershell
cp .env.example .env
docker compose up --build
```
