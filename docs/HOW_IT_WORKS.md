# How LandTrace AI Works

LandTrace AI mirrors the exact workflow presented in the in-app **How It Works** guide (`/how-it-works`) across citizens, revenue officers, and administrators.

---

## Step-by-Step User Journey

1. **Account Creation & Role Isolation (`/register`, `/login`)**
   - New users register as **Citizen** (`citizen`), **Revenue Officer**, or **Administrator**.
   - To prevent unauthorized elevation, backend registration always creates active accounts as `citizen` and flags Officer/Admin requests as `pending_verification` until approved out-of-band or via an Administrator in `/admin`.
   - Authentication returns a 15-minute JWT access token paired with a database-stored, SHA-256 rotated refresh token (7 days standard, 30 days with "Remember me").

2. **Land Record Entry & Portfolio Tracking (`/citizen`, `/land-records`)**
   - Citizens enter a survey number, optional subdivision, state/district/taluk/village metadata, declared extent (acres/hectares), ownership summary, and a boundary polygon (`EPSG:4326` WKT).
   - Submitting a record creates both the `land_records` entry and an initial `verification_requests` ticket (`status = pending`).

3. **Document Upload & Integrity Hashing (`/documents/upload`)**
   - Users upload PDF or image documents (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.tiff`, `.tif`, up to `15 MB`).
   - The backend checks file magic bytes, parses PDFs with PyMuPDF (`fitz`) or images with Pillow to reject malformed payloads, computes a `SHA-256` hash, and persists the file to local storage (`LOCAL_STORAGE_DIR`) or Supabase Storage (`S3CompatibleDocumentStorage`).

4. **Preprocessing, Multi-Engine OCR & Entity Extraction (`/documents/processing`, `/documents/ocr`)**
   - **Digital PDFs**: PyMuPDF extracts embedded Unicode text directly when 15 or more characters are detected (`pymupdf_unicode_text`).
   - **Scanned PDFs & Images**: Pages render at 200 DPI and pass through OpenCV EXIF transpose, upscaling (if width `< 1000px`), bilateral filtering, CLAHE contrast boost, and Otsu affine deskewing (`0.4°–15°`).
   - **OCR Engine Selection**: Runs `Tesseract OCR` (`tam+eng+hin`) by default; if Tesseract is missing on the host, fails over automatically to `RapidOCR` ONNX and flags a dependency warning.
   - **Field Extraction**: Extracts 12 structured fields (`owner_name`, `survey_number`, `subdivision_number`, `patta_number`, `village`, `taluk`, `district`, `state`, `land_extent`, `land_classification`, `document_date`, `registration_reference`). Missing values remain `null` — the extractor never guesses missing fields.

5. **Classification, Duplicate Scan & Explainable Risk Scoring (`/documents/classification`, `/documents/duplicates`, `/documents/risk`)**
   - Weighted keyword rules classify documents into 9 categories (`patta`, `chitta`, `adangal`, `sale_deed`, `encumbrance_certificate`, `fmb_sketch`, `land_tax_receipt`, `other_land_document`, or `unknown_non_land`).
   - Pairwise checks compare `SHA-256` hashes (`exact_duplicate`) and normalized text + entity bonuses (`near_duplicate >= 0.78`, `potentially_related >= 0.45`).
   - Risk analysis highlights concrete reasons such as low OCR confidence (`< 0.72`), missing registration references, duplicate overlaps, or discrepancies against a linked parcel.

6. **Human Review & Cross-Document Comparison (`/documents/review`, `/documents/compare`)**
   - Citizens can correct OCR extraction typos while the database retains `original_ocr_value` alongside `corrected_value`.
   - Officers (`revenue_officer` / `administrator`) can formally verify, request corrections, or reject documents, and compare 2–6 documents side by side to spot conflicting field values.

7. **Spatial Validation & GIS Exploration (`/gis-map`, `/workbench`, `/analytics`)**
   - On PostgreSQL + PostGIS (or Shapely + PyProj fallback), LandTrace AI checks polygon topology validity (`ST_IsValid`), computes accurate projected area in dynamic UTM zones to detect `> 15%` declared-area mismatches, identifies neighboring overlaps (`> 1.0 m²`), runs point-in-polygon queries (`ST_Covers`), measures centroid/boundary distances, and imports/exports RFC 7946 GeoJSON.
   - Real aggregate counts and monthly audit activity appear in **Land Analytics** (`/analytics`).

8. **Duplicate Record Review & Officer Decision (`/land-records`, `/officer`)**
   - Scanning land records detects duplicate candidates sharing normalized `(district, village, survey_number, subdivision_number)` or document hashes.
   - Authorized users can dismiss, mark distinct, or merge duplicates safely (archiving the secondary record as `archived_merged` while re-linking documents/history).
   - Revenue Officers claim pending `VerificationRequest`s and issue `approve`, `reject`, or `request_correction` outcomes, updating notifications and audit logs.

9. **Privacy-Scoped Bilingual AI Assistance (`/assistant`)**
   - Users ask land-law questions in English or Tamil (e.g., Patta vs. Chitta, FMB sketches, EC verification, unit conversions) or check their own portfolio/document counts.
   - Queries referencing private user holdings are fulfilled strictly inside the backend DB without touching external APIs; general governance questions use `gemini-3.5-flash-lite` (when enabled) with seamless fallback to the 7-source Offline RAG corpus.
