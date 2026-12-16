# Project Overview — LandTrace AI

## 1. Executive Summary

**LandTrace AI** (`v0.6.0`) is a full-stack geospatial land intelligence, citizen registry, and bilingual document verification platform engineered around PostgreSQL + PostGIS, FastAPI, and React + TypeScript. It helps landowners, revenue officers, and platform administrators digitize land records (such as Patta, Chitta, Adangal, Encumbrance Certificates, and Sale Deeds), run multilingual optical character recognition (OCR) with human-in-the-loop correction, validate parcel geometries spatially, detect duplicate records safely, and consult a privacy-scoped AI Land Assistant in English and Tamil.

- **Live Web Application**: https://landtrace-ai.vercel.app
- **Production Backend API**: https://landtrace-ai-backend.onrender.com (Swagger UI at `/docs`, health probe at `/api/v1/health`)
- **Repository**: https://github.com/AbishekTech06/-LANDTRACE-AI.git

---

## 2. Problem Statement

In Indian and Tamil Nadu land administration workflows, property diligence spans fragmented artifacts across revenue extracts (Patta, Chitta, A-Register, Adangal), survey maps (FMB sketches), and registration deeds (Sale Deeds, Encumbrance Certificates). Reviewing these files manually creates practical challenges:

1. **Unstructured Scanned Records**: Paper extracts and PDFs frequently arrive skewed, noisy, low-contrast, or bilingual (`Tamil + English + Hindi`), making manual data entry error-prone.
2. **Spatial & Boundary Blind Spots**: Comparing declared acreage against boundary polygons, checking for geometry self-intersections, or spotting cross-parcel overlaps is impractical without a projected GIS engine.
3. **Hidden Duplicate Submissions**: Citizens or offices may upload duplicate scans or slightly modified survey records across workflows without noticing conflicting entries.
4. **Opaque Risk & Privacy Risks**: Sending private property deeds blindly to external generative AI services exposes personal holdings, while unverified OCR guesses can be mistaken for statutory proof if not clearly separated from legal verification.

---

## 3. Proposed Solution

LandTrace AI addresses these challenges through an integrated, audit-logged workflow grounded strictly in real database records and explicit human review:

- **Isolated Dual-Mode Spatial Database**: Stores parcel geometries in `EPSG:4326` (`SRID 4326`) with PostGIS `GIST` spatial indexes in production (`PostgreSQL 16 + PostGIS 3.3.7`), and supports an explicit local SQLite fallback mode (`ALLOW_SQLITE_FALLBACK=true`) for offline unit testing and development.
- **Multilingual Document Intelligence Pipeline**: Streams uploaded PDFs/images through magic-byte and structural validation (`PyMuPDF` / `Pillow`), OpenCV deskewing and CLAHE preprocessing, `Tesseract OCR` (`tam+eng+hin`) with automatic `RapidOCR` ONNX fallback, 12-field rule-based entity extraction, pairwise SHA-256 + sequence similarity duplicate matching, and editable human verification.
- **Dual-Engine Spatial Intelligence**: Validates polygon validity, UTM-projected area discrepancies (`> 15%`), parcel overlaps (`> 1.0 m²`), point-in-polygon containment, centroid/boundary distances, and GeoJSON import/export via PostGIS SQL (`ST_IsValid`, `ST_Overlaps`, `ST_Covers`, `ST_Distance`) or Shapely + PyProj when running in fallback mode.
- **Privacy-Scoped AI Assistant**: Answers personal holdings queries locally using the authenticated user's isolated database rows without transmitting them externally, while general Tamil Nadu and India land governance queries use `gemini-3.5-flash-lite` or automatic 7-source Offline RAG fallback.
- **Role-Based Governance**: Enforces strict separation between **Citizen**, **Revenue Officer**, and **Administrator** roles using Argon2id password hashing, HS256 JWT access tokens, SHA-256 rotated refresh tokens, and immutable `audit_logs`.

---

## 4. Target Users

| Role | Access Scope | Primary Workflows |
|---|---|---|
| **Citizen** (`citizen`) | Scoped strictly to own land records, own documents, own verification applications, own notifications, and own AI conversations | Register parcel geometries, upload deeds/extracts for OCR, correct OCR mistakes, explore boundaries on GIS Explorer, run Workbench spatial checks, review flagged duplicate records, and consult AI Land Assistant |
| **Revenue Officer** (`revenue_officer`) | Elevated access to district/platform verification queues and document/record review workflows (requires Administrator approval on signup) | Claim pending verification requests, inspect document vs. parcel evidence and explainable risk indicators, resolve duplicate matches, approve/reject/request corrections |
| **Administrator** (`administrator`) | Platform governance across user management, verification approvals, and audit trails | Approve or revoke Officer/Admin role authorizations, inspect immutable `audit_logs`, monitor PostGIS and document pipeline telemetry, and delete/audit records |

---

## 5. Non-Legal Verification Principle

LandTrace AI is an analytical and operational decision-support tool. Across its UI, APIs, OCR reports, spatial risk checks, and AI Assistant disclaimers, it explicitly states that **OCR extractions, automated risk scores, user-drawn polygons, and AI answers do not confer statutory land title** and do not replace certified extracts from Revenue/Taluk offices (`eservices.tn.gov.in`), Registration departments (`tnreginet.gov.in`), or licensed surveyors.
