# LandTrace AI — Phase 01 Architecture

## Overview

Phase 01 establishes the foundational monorepo structure, runtime configuration, dual-mode spatial database layer, and the LandTrace AI visual design system.

## Database Strategy (PostgreSQL + PostGIS with SQLite Fallback)

1. **Primary Mode (PostgreSQL + PostGIS)**:
   - Configured via `DATABASE_URL=postgresql+psycopg://...`.
   - On startup, `backend/app/db/session.py` executes a bounded connectivity probe (`DB_CONNECT_TIMEOUT_SECONDS`) and checks `pg_extension` for `postgis`.
   - Spatial geometry columns use `GeoGeometry`, a SQLAlchemy `TypeDecorator` backed by GeoAlchemy2 `Geometry(geometry_type='GEOMETRY', srid=4326)`.

2. **Fallback Mode (SQLite)**:
   - Triggered automatically when PostgreSQL is unreachable and `ALLOW_SQLITE_FALLBACK=true`, or explicitly when `DATABASE_URL` uses `sqlite://`.
   - Enables SQLite `WAL` journal mode and `PRAGMA foreign_keys=ON`.
   - `GeoGeometry` transparently serializes WKT/GeoJSON spatial payloads as `TEXT` so domain models and API schemas behave identically during local/offline runs.

## Design System (Obsidian Cartographic Aesthetic)

- **Canvas & Surfaces**: Deep slate obsidian (`#070b10` base, `#0d131b` primary panel, `#131b26` elevated surface) with crisp `1px` hairline borders.
- **Accents**: Terrain Emerald (`#10b981`) for verified spatial telemetry, Satellite Cyan (`#06b6d4`) for active AI/sensor overlays, Amber (`#f59e0b`) for fallback/warning states, and Crimson (`#ef4444`) for anomalies.
- **Typography**: `Plus Jakarta Sans` / `Inter` for UI hierarchy and `JetBrains Mono` for coordinates, SRIDs, parcel hashes, and live status telemetry.
