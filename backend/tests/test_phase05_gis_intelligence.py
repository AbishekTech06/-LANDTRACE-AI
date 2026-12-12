from pathlib import Path

import fitz
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select

from app.core.config import get_settings
from app.db.session import get_engine, reset_db_state
from app.main import create_application
from app.models.land import LandRecord
from app.services.spatial_validation_service import compute_projected_metrics

STRONG_PASSWORD = "LandTrace#2026Auth!"


def _make_pdf(text: str) -> bytes:
    doc = fitz.open()
    p = doc.new_page(width=595, height=842)
    p.insert_text((48, 72), text, fontsize=12)
    out = doc.tobytes()
    doc.close()
    return out


def _setup_app(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, name: str = "p5.db"):
    db_file = tmp_path / name
    storage_dir = tmp_path / "storage"
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("JWT_SECRET_KEY", "phase05-test-secret-key-with-more-than-32-bytes")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("ALLOW_SQLITE_FALLBACK", "true")
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(storage_dir))
    reset_db_state()
    get_settings.cache_clear()
    return create_application()


def _register_and_login(client: TestClient, *, full_name: str, email: str) -> dict:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "mobile_number": "+919876543210",
            "password": STRONG_PASSWORD,
            "confirm_password": STRONG_PASSWORD,
            "state": "Karnataka",
            "district": "Bengaluru Urban",
            "account_type": "citizen",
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


def test_phase05_alembic_migration_and_indexes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_file = tmp_path / "alembic_p5.db"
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
        "land_record_history",
        "document_parcel_matches",
        "spatial_validation_issues",
        "spatial_risk_indicators",
    }.issubset(tables)

    idx_names = {idx["name"] for idx in inspector.get_indexes("land_records")}
    assert "ix_land_records_spatial_lookup" in idx_names


def test_projected_utm_area_and_self_intersection_validation(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # ~0.005 x 0.005 deg polygon near Bengaluru (~77.6E, 13.08N -> UTM 43N EPSG:32643)
    _, metrics = compute_projected_metrics(
        "POLYGON((77.595 13.078, 77.600 13.078, 77.600 13.083, 77.595 13.083, 77.595 13.078))"
    )
    assert metrics.utm_epsg == 32643
    assert metrics.is_valid is True
    # Roughly 540m x 553m = ~300,000 m² (~74 acres), NOT ~0.000025 degree²
    assert 250_000 < metrics.area_sq_meters < 350_000

    app = _setup_app(tmp_path, monkeypatch, "spatial_val.db")
    with TestClient(app) as client:
        alice = _register_and_login(client, full_name="Alice", email="alice.p5@example.com")
        headers = {"Authorization": f"Bearer {alice['access_token']}"}

        # Self-intersecting bowtie polygon flagged by spatial-validation
        bad_res = client.post(
            "/api/v1/gis/spatial-validation",
            headers=headers,
            json={
                "geometry_wkt": "POLYGON((77.5 13.0, 77.6 13.1, 77.5 13.1, 77.6 13.0, 77.5 13.0))"
            },
        )
        assert bad_res.status_code == 200
        body = bad_res.json()
        assert body["spatial_engine"]["spatial_engine_mode"] == "sqlite_shapely_fallback"
        assert body["projected_metrics"]["is_valid"] is False
        assert body["issues"][0]["issue_type"] == "self_intersection"

        # Seeded synthetic demo overlap KA-BLR-218/C vs KA-BLR-219/D detected
        all_val = client.post("/api/v1/gis/spatial-validation", headers=headers, json={})
        assert all_val.status_code == 200
        val_data = all_val.json()
        assert val_data["total_issues_detected"] >= 1
        overlap_found = any(
            iss["issue_type"] == "overlapping_parcels"
            for item in val_data["results"]
            for iss in item["issues"]
        )
        assert overlap_found is True


def test_geojson_doc_matching_ambiguity_history_privacy_and_analytics(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app = _setup_app(tmp_path, monkeypatch, "p5_full.db")

    with TestClient(app) as client:
        alice = _register_and_login(client, full_name="Alice Geo", email="alice.geo@example.com")
        bob = _register_and_login(client, full_name="Bob Geo", email="bob.geo@example.com")
        a_h = {"Authorization": f"Bearer {alice['access_token']}"}
        b_h = {"Authorization": f"Bearer {bob['access_token']}"}

        # 1. GeoJSON FeatureCollection includes synthetic demo parcels when opted in
        geojson = client.get("/api/v1/gis/parcels/geojson?include_demo=true", headers=a_h).json()
        assert geojson["type"] == "FeatureCollection"
        assert len(geojson["features"]) >= 7

        # 2. Historical comparison: KA-BLR-104/A has 2 snapshots; TN-CHN-312/D has none
        parcels = client.get("/api/v1/gis/parcels?include_demo=true", headers=a_h).json()
        ka104 = next(p for p in parcels if p["survey_number"] == "KA-BLR-104/A")
        tn312 = next(p for p in parcels if p["survey_number"] == "TN-CHN-312/D")

        hist_yes = client.get(
            f"/api/v1/gis/historical-comparison/{ka104['id']}", headers=a_h
        ).json()
        assert hist_yes["history_available"] is True
        assert len(hist_yes["differences"]) >= 1

        hist_no = client.get(
            f"/api/v1/gis/historical-comparison/{tn312['id']}", headers=a_h
        ).json()
        assert hist_no["history_available"] is False
        assert "cannot be performed" in hist_no["message"]

        # 3. Alice creates two private parcels sharing base survey '990' in Jakkur -> ambiguous doc match
        p_a = client.post(
            "/api/v1/citizen/records",
            headers=a_h,
            json={
                "survey_number": "990/1",
                "title": "Alice North Split",
                "state": "Karnataka",
                "district": "Bengaluru Urban",
                "taluk": "Yelahanka",
                "village": "Jakkur",
                "extent_acres": 2.0,
                "land_type": "agricultural",
                "ownership_summary": "Alice Geo",
            },
        ).json()
        client.post(
            "/api/v1/citizen/records",
            headers=a_h,
            json={
                "survey_number": "990/2",
                "title": "Alice South Split",
                "state": "Karnataka",
                "district": "Bengaluru Urban",
                "taluk": "Yelahanka",
                "village": "Jakkur",
                "extent_acres": 2.0,
                "land_type": "agricultural",
                "ownership_summary": "Alice Geo",
            },
        )

        # Privacy check: Bob cannot inspect Alice's private parcel or spatial analysis
        assert client.get(f"/api/v1/gis/parcels/{p_a['id']}", headers=b_h).status_code == 403
        assert (
            client.get(
                f"/api/v1/gis/parcels/{p_a['id']}/spatial-analysis", headers=b_h
            ).status_code
            == 403
        )

        # Alice uploads a PDF referencing base survey 990 (no subdivision) -> ambiguous match
        amb_pdf = _make_pdf(
            "PATTA EXTRACT\nSurvey No: 990\nVillage: Jakkur\nTaluk: Yelahanka\nDistrict: Bengaluru Urban\nExtent: 2.00 Acres\n"
        )
        doc_up = client.post(
            "/api/v1/documents/upload",
            headers=a_h,
            data={"auto_process": "true"},
            files={"files": ("jakkur_990.pdf", amb_pdf, "application/pdf")},
        ).json()["uploaded"][0]

        match_res = client.post(
            "/api/v1/gis/document-matching",
            headers=a_h,
            json={"document_id": doc_up["id"]},
        ).json()
        assert match_res["is_ambiguous"] is True
        assert len(match_res["candidates"]) >= 2
        assert all(c["selected"] is False for c in match_res["candidates"])

        # Bob cannot run document-matching on Alice's document
        assert (
            client.post(
                "/api/v1/gis/document-matching",
                headers=b_h,
                json={"document_id": doc_up["id"]},
            ).status_code
            == 403
        )

        # 4. Submit spatial analysis for review & generate spatial verification summary
        rev_res = client.post(
            f"/api/v1/gis/risk-indicators/{p_a['id']}/submit-review",
            headers=a_h,
            json={"comments": "Please verify projected UTM area variance on 990/1."},
        )
        assert rev_res.status_code == 200
        assert rev_res.json()["status"] == "submitted_for_review"

        summary = client.get(
            f"/api/v1/gis/parcels/{p_a['id']}/verification-summary", headers=a_h
        ).json()
        assert summary["parcel"]["survey_number"] == "990/1"
        assert "never declare legal land ownership" in summary["risk_analysis"]["official_verification_decisions"]["disclaimer"]

        # 5. Filtered GIS analytics
        analytics = client.get(
            "/api/v1/gis/analytics?district=Bengaluru Urban", headers=a_h
        ).json()
        assert analytics["total_mapped_parcels"] >= 4
        assert analytics["historical_comparison_available"] >= 1
