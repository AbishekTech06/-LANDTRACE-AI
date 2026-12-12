import io
from pathlib import Path

import fitz  # PyMuPDF
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
from sqlalchemy import inspect, select

from app.core.config import get_settings
from app.db.session import get_engine, get_session_factory, reset_db_state
from app.main import create_application
from app.models.user import User, UserRole, VerificationStatus
from app.services.document_storage_service import LocalDocumentStorage

STRONG_PASSWORD = "LandTrace#2026Auth!"


def _make_pdf_bytes(pages: list[str]) -> bytes:
    doc = fitz.open()
    for text in pages:
        page = doc.new_page(width=595, height=842)
        if text.isascii():
            page.insert_text((48, 72), text, fontsize=12)
        else:
            escaped = text.replace("&", "&amp;").replace("<", "&lt;").replace("\n", "<br/>")
            page.insert_htmlbox((48, 60, 545, 780), f"<div style='font-size:12px;'>{escaped}</div>")
    data = doc.tobytes()
    doc.close()
    return data


def _make_png_with_text(lines: list[str]) -> bytes:
    img = Image.new("RGB", (1100, 520), color=(250, 250, 248))
    draw = ImageDraw.Draw(img)
    y = 50
    for line in lines:
        draw.text((60, y), line, fill=(15, 20, 25))
        y += 58
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _setup_app(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, name: str = "p4.db"):
    db_file = tmp_path / name
    storage_dir = tmp_path / "storage"
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("JWT_SECRET_KEY", "phase04-test-secret-key-with-more-than-32-bytes")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("ALLOW_SQLITE_FALLBACK", "true")
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(storage_dir))
    monkeypatch.setenv("STORAGE_BACKEND", "local")
    reset_db_state()
    get_settings.cache_clear()
    return create_application(), storage_dir


def _register_and_login(
    client: TestClient, *, full_name: str, email: str, account_type: str = "citizen"
) -> dict:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "mobile_number": "+919876543210",
            "password": STRONG_PASSWORD,
            "confirm_password": STRONG_PASSWORD,
            "state": "Tamil Nadu",
            "district": "Chennai",
            "account_type": account_type,
            "terms_accepted": True,
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": STRONG_PASSWORD},
    )
    assert login.status_code == 200
    return login.json()


def test_phase04_alembic_migration_tables(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_file = tmp_path / "alembic_p4.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    reset_db_state()
    get_settings.cache_clear()

    backend_dir = Path(__file__).resolve().parents[1]
    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    cfg.set_main_option("sqlalchemy.url", db_url)

    command.upgrade(cfg, "head")
    inspector = inspect(get_engine())
    tables = set(inspector.get_table_names())
    assert {
        "document_processing_jobs",
        "document_ocr_pages",
        "extracted_land_fields",
        "document_comparison_results",
        "duplicate_matches",
        "document_risk_indicators",
        "document_review_history",
    }.issubset(tables)

    doc_cols = {c["name"] for c in inspector.get_columns("land_documents")}
    assert {"storage_key", "storage_backend", "processing_status", "review_status"}.issubset(
        doc_cols
    )


def test_storage_path_traversal_and_file_validation(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    storage = LocalDocumentStorage(str(tmp_path / "safe_store"))
    with pytest.raises(Exception):
        storage.save_bytes("../escape.pdf", b"evil")

    app, _ = _setup_app(tmp_path, monkeypatch, "validation.db")
    with TestClient(app) as client:
        alice = _register_and_login(client, full_name="Alice", email="alice.val@example.com")
        headers = {"Authorization": f"Bearer {alice['access_token']}"}

        # Spoofed PDF extension containing plain text -> rejected
        spoofed = client.post(
            "/api/v1/documents/upload",
            headers=headers,
            files={"files": ("fake.pdf", b"NOT A REAL PDF BINARY", "application/pdf")},
        )
        assert spoofed.status_code == 400

        # Unsupported extension -> rejected
        unsupported = client.post(
            "/api/v1/documents/upload",
            headers=headers,
            files={"files": ("malware.exe", b"MZ1234", "application/octet-stream")},
        )
        assert unsupported.status_code == 400


def test_real_pdf_and_raster_ocr_extraction_classification_and_missing_dep_check(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app, storage_dir = _setup_app(tmp_path, monkeypatch, "ocr.db")

    patta_pdf = _make_pdf_bytes(
        [
            (
                "GOVERNMENT OF TAMIL NADU - PATTA EXTRACT\n"
                "Patta No: 412\n"
                "Owner Name: Karthik Subramanian\n"
                "Survey No: 108/2A\n"
                "Subdivision: 2A\n"
                "Village: Sholinganallur\n"
                "Taluk: Sholinganallur\n"
                "District: Chennai\n"
                "State: Tamil Nadu\n"
                "Land Extent: 2.40 Acres\n"
                "Land Classification: Agricultural Wet Land (Nanjai)\n"
                "Document Date: 14-08-2024\n"
            ),
            # Second page checks Tamil Unicode handling & page-wise tracking
            "தமிழ் நில ஆவணம் - பட்டா எண்: 412\nசர்வே எண்: 108/2A\nகிராமம்: சோழிங்கநல்லூர்",
        ]
    )
    non_land_pdf = _make_pdf_bytes(
        ["COFFEE HOUSE INVOICE #8812\n2x Espresso - 240 INR\nThank you for visiting!"]
    )
    raster_png = _make_png_with_text(
        [
            "PATTA LAND EXTRACT",
            "Patta No: 915",
            "Survey No: 224/1B",
            "Owner Name: Meena Sundaram",
            "Village: Pallikaranai",
            "District: Chennai",
            "Extent: 1.50 Acres",
        ]
    )

    with TestClient(app) as client:
        user = _register_and_login(client, full_name="Karthik", email="karthik@example.com")
        headers = {"Authorization": f"Bearer {user['access_token']}"}

        # Check capabilities endpoint
        caps = client.get("/api/v1/documents/capabilities", headers=headers)
        assert caps.status_code == 200
        assert caps.json()["storage_backend"] == "local"

        # Upload real PDF + non-land PDF + real PNG image
        up_res = client.post(
            "/api/v1/documents/upload",
            headers=headers,
            data={"auto_process": "true"},
            files=[
                ("files", ("patta_chennai.pdf", patta_pdf, "application/pdf")),
                ("files", ("coffee_invoice.pdf", non_land_pdf, "application/pdf")),
                ("files", ("patta_scan.png", raster_png, "image/png")),
            ],
        )
        assert up_res.status_code == 201
        payload = up_res.json()
        assert len(payload["uploaded"]) == 3
        patta_doc_id = payload["uploaded"][0]["id"]
        invoice_doc_id = payload["uploaded"][1]["id"]
        png_doc_id = payload["uploaded"][2]["id"]

        # Verify actual binary file exists on disk under storage_dir
        stored_files = list(storage_dir.rglob("*"))
        assert any(p.is_file() for p in stored_files)

        # Verify binary preview streaming works
        preview = client.get(f"/api/v1/documents/{patta_doc_id}/preview", headers=headers)
        assert preview.status_code == 200
        assert preview.content.startswith(b"%PDF-")

        # Verify Patta PDF extraction & classification
        extracted = client.get(
            f"/api/v1/documents/{patta_doc_id}/extracted-data", headers=headers
        ).json()
        assert extracted["document"]["predicted_document_type"] == "patta"
        assert "ta" in extracted["document"]["detected_languages"]
        assert "en" in extracted["document"]["detected_languages"]
        field_map = {f["field_key"]: f for f in extracted["fields"]}
        assert field_map["owner_name"]["normalized_value"] == "Karthik Subramanian"
        assert field_map["survey_number"]["normalized_value"] == "108/2A"
        assert field_map["patta_number"]["normalized_value"] == "412"
        # Registration reference wasn't in the Patta PDF -> MUST be None (never invented)
        assert field_map["registration_reference"]["normalized_value"] is None

        # Verify unrelated coffee invoice is NOT classified as a valid land record
        inv_extracted = client.get(
            f"/api/v1/documents/{invoice_doc_id}/extracted-data", headers=headers
        ).json()
        assert inv_extracted["document"]["predicted_document_type"] == "unknown_non_land"

        # Verify real raster PNG OCR via OpenCV + RapidOCR / Tesseract
        png_extracted = client.get(
            f"/api/v1/documents/{png_doc_id}/extracted-data", headers=headers
        ).json()
        assert png_extracted["document"]["processing_status"] == "completed"
        assert png_extracted["pages"][0]["preprocessing_metrics"]["steps_applied"]

        # Verify explicit tesseract request when binary absent reports dependency_missing honestly
        from app.services.ocr_service import _find_tesseract_binary

        if _find_tesseract_binary(get_settings()) is None:
            dep_job = client.post(
                f"/api/v1/documents/{png_doc_id}/process",
                headers=headers,
                json={"preferred_engine": "tesseract"},
            )
            assert dep_job.status_code == 200
            assert dep_job.json()["status"] == "dependency_missing"
            assert "Tesseract OCR" in (dep_job.json()["dependency_warning"] or "")


def test_comparison_duplicates_risk_privacy_and_human_review(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app, _ = _setup_app(tmp_path, monkeypatch, "workflow.db")

    doc_a_pdf = _make_pdf_bytes(
        [
            "PATTA EXTRACT\n"
            "Patta No: 501\n"
            "Owner Name: Lakshmi Narayanan\n"
            "Survey No: 77/4A\n"
            "Village: Adyar\n"
            "Taluk: Mylapore\n"
            "District: Chennai\n"
            "Land Extent: 2.00 Acres\n"
            "Document Date: 10-01-2023\n"
        ]
    )
    doc_b_pdf = _make_pdf_bytes(
        [
            "SALE DEED CONVEYANCE\n"
            "Owner Name: R. Venkataraman\n"
            "Survey No: 77/4A\n"
            "Village: Adyar\n"
            "Taluk: Mylapore\n"
            "District: Chennai\n"
            "Land Extent: 2.65 Acres\n"
            "Document Date: 18-09-2024\n"
            "Registration No: SRO-CHN-2024-8821\n"
        ]
    )

    with TestClient(app) as client:
        citizen_a = _register_and_login(client, full_name="Lakshmi", email="lakshmi@example.com")
        citizen_b = _register_and_login(client, full_name="Other", email="other@example.com")
        officer = _register_and_login(
            client,
            full_name="Officer Priya",
            email="priya.off@example.com",
            account_type="revenue_officer",
        )

        # Promote officer in DB
        db = get_session_factory()()
        try:
            row = db.scalar(select(User).where(User.email == "priya.off@example.com"))
            assert row is not None
            row.role = UserRole.REVENUE_OFFICER.value
            row.verification_status = VerificationStatus.VERIFIED.value
            db.commit()
        finally:
            db.close()

        officer = client.post(
            "/api/v1/auth/login",
            json={"email": "priya.off@example.com", "password": STRONG_PASSWORD},
        ).json()

        a_h = {"Authorization": f"Bearer {citizen_a['access_token']}"}
        b_h = {"Authorization": f"Bearer {citizen_b['access_token']}"}
        off_h = {"Authorization": f"Bearer {officer['access_token']}"}

        # Citizen A creates a LandRecord and uploads Doc A, Exact Duplicate of Doc A, and Doc B
        rec = client.post(
            "/api/v1/citizen/records",
            headers=a_h,
            json={
                "survey_number": "77/4A",
                "title": "Adyar Homestead",
                "state": "Tamil Nadu",
                "district": "Chennai",
                "taluk": "Mylapore",
                "village": "Adyar",
                "extent_acres": 2.00,
                "land_type": "residential",
                "ownership_summary": "Lakshmi Narayanan",
            },
        ).json()

        up_a = client.post(
            "/api/v1/documents/upload",
            headers=a_h,
            data={"land_record_id": str(rec["id"]), "auto_process": "true"},
            files={"files": ("patta_a.pdf", doc_a_pdf, "application/pdf")},
        ).json()["uploaded"][0]

        up_dup = client.post(
            "/api/v1/documents/upload",
            headers=a_h,
            data={"land_record_id": str(rec["id"]), "auto_process": "true"},
            files={"files": ("patta_a_copy.pdf", doc_a_pdf, "application/pdf")},
        ).json()["uploaded"][0]

        up_b = client.post(
            "/api/v1/documents/upload",
            headers=a_h,
            data={"land_record_id": str(rec["id"]), "auto_process": "true"},
            files={"files": ("sale_deed_b.pdf", doc_b_pdf, "application/pdf")},
        ).json()["uploaded"][0]

        # Duplicate detection identifies exact SHA-256 duplicate on up_dup
        dups = client.get(f"/api/v1/documents/{up_dup['id']}/duplicates", headers=a_h).json()
        assert any(d["match_category"] == "exact_duplicate" for d in dups)

        # Multi-document comparison detects extent & owner conflict + survey exact match
        cmp_res = client.post(
            "/api/v1/documents/compare",
            headers=a_h,
            json={"document_ids": [up_a["id"], up_b["id"]]},
        )
        assert cmp_res.status_code == 200
        cmp_data = cmp_res.json()
        assert cmp_data["summary"]["conflicts"] >= 2
        matrix = {m["field_key"]: m for m in cmp_data["field_matrix"]}
        assert matrix["survey_number"]["status"] == "exact_match"
        assert matrix["land_extent"]["status"] == "conflict"

        # Risk analysis on Doc B flags owner & extent mismatch vs linked LandRecord
        risk = client.get(f"/api/v1/documents/{up_b['id']}/risk-analysis", headers=a_h).json()
        cats = {i["risk_category"] for i in risk["indicators"]}
        assert "land_extent_mismatch" in cats
        assert "owner_name_inconsistency" in cats
        assert "NOT legal proof of fraud" in risk["disclaimer"]

        # Citizen B is strictly blocked from Citizen A's document (privacy enforcement)
        assert client.get(f"/api/v1/documents/{up_a['id']}", headers=b_h).status_code == 403
        assert client.get(f"/api/v1/documents/{up_a['id']}/preview", headers=b_h).status_code == 403
        assert (
            client.post(
                "/api/v1/documents/compare",
                headers=b_h,
                json={"document_ids": [up_a["id"], up_b["id"]]},
            ).status_code
            == 403
        )

        # Citizen A can correct fields & submit for verification, but cannot execute officer 'verify'
        corr = client.post(
            f"/api/v1/documents/{up_b['id']}/review",
            headers=a_h,
            json={
                "action": "submit_for_verification",
                "field_corrections": {"owner_name": "Lakshmi Narayanan"},
                "comments": "Corrected OCR owner name before officer review.",
            },
        )
        assert corr.status_code == 200
        assert corr.json()["document"]["review_status"] == "submitted_for_verification"

        forbidden_verify = client.post(
            f"/api/v1/documents/{up_b['id']}/review",
            headers=a_h,
            json={"action": "verify", "comments": "Self-approve"},
        )
        assert forbidden_verify.status_code == 403

        # Revenue Officer verifies document and generates final Verification Report
        off_verify = client.post(
            f"/api/v1/documents/{up_b['id']}/review",
            headers=off_h,
            json={"action": "verify", "comments": "Verified against original SRO register."},
        )
        assert off_verify.status_code == 200
        assert off_verify.json()["document"]["review_status"] == "verified"

        report = client.get(f"/api/v1/documents/{up_b['id']}/report", headers=off_h).json()
        assert report["official_verification_status"]["review_status"] == "verified"
        assert len(report["official_verification_status"]["review_history"]) >= 2
