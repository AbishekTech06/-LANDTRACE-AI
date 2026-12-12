from pathlib import Path

import fitz
import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.rate_limit import reset_rate_limiter
from app.db.session import reset_db_state
from app.main import create_application

STRONG_PASSWORD = "LandTrace#2026Auth!"


def _make_pdf(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_text((48, 72), text, fontsize=12)
    data = doc.tobytes()
    doc.close()
    return data


def _setup_app(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, name: str = "p6.db"):
    db_file = tmp_path / name
    storage_dir = tmp_path / "storage"
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("JWT_SECRET_KEY", "phase06-test-secret-key-with-sufficient-entropy-64bytes")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("ALLOW_SQLITE_FALLBACK", "true")
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(storage_dir))
    monkeypatch.setenv("AI_EXTERNAL_ENABLED", "false")
    reset_rate_limiter()
    reset_db_state()
    get_settings.cache_clear()
    return create_application()


def _register_login(client: TestClient, *, full_name: str, email: str) -> dict:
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


def test_security_headers_document_download_delete_and_rate_limit(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app = _setup_app(tmp_path, monkeypatch, "p6_sec.db")
    with TestClient(app) as client:
        alice = _register_login(client, full_name="Alice Citizen", email="alice.p6@example.com")
        bob = _register_login(client, full_name="Bob Citizen", email="bob.p6@example.com")
        a_h = {"Authorization": f"Bearer {alice['access_token']}"}
        b_h = {"Authorization": f"Bearer {bob['access_token']}"}

        # Security headers verified on health
        h_res = client.get("/api/v1/health")
        assert h_res.headers.get("X-Content-Type-Options") == "nosniff"
        assert h_res.headers.get("X-Frame-Options") == "DENY"

        # Upload PDF & verify download + isolation + delete
        pdf_bytes = _make_pdf("PATTA\nSurvey Number: 301/4A\nVillage: Velachery\nDistrict: Chennai\nExtent: 1.50 Acres")
        up = client.post(
            "/api/v1/documents/upload",
            headers=a_h,
            data={"auto_process": "false"},
            files={"files": ("velachery_patta.pdf", pdf_bytes, "application/pdf")},
        )
        assert up.status_code == 201
        doc_id = up.json()["uploaded"][0]["id"]

        dl_res = client.get(f"/api/v1/documents/{doc_id}/download", headers=a_h)
        assert dl_res.status_code == 200
        assert "attachment" in dl_res.headers.get("Content-Disposition", "")
        assert dl_res.content == pdf_bytes

        # Cross-user isolation
        assert client.get(f"/api/v1/documents/{doc_id}/download", headers=b_h).status_code == 403
        assert client.delete(f"/api/v1/documents/{doc_id}", headers=b_h).status_code == 403

        # Authorized delete succeeds and subsequent access returns 404
        del_res = client.delete(f"/api/v1/documents/{doc_id}", headers=a_h)
        assert del_res.status_code == 200
        assert client.get(f"/api/v1/documents/{doc_id}", headers=a_h).status_code == 404

        # Rate limiter triggers HTTP 429 on forced enforcement
        for _ in range(30):
            client.post(
                "/api/v1/auth/login",
                headers={"x-enforce-rate-limit": "1"},
                json={"email": "alice.p6@example.com", "password": "WrongPassword!1"},
            )
        limited = client.post(
            "/api/v1/auth/login",
            headers={"x-enforce-rate-limit": "1"},
            json={"email": "alice.p6@example.com", "password": "WrongPassword!1"},
        )
        assert limited.status_code == 429


def test_gis_tools_geojson_import_and_record_duplicate_merge(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app = _setup_app(tmp_path, monkeypatch, "p6_gis.db")
    with TestClient(app) as client:
        alice = _register_login(client, full_name="Kavitha N", email="kavitha.p6@example.com")
        headers = {"Authorization": f"Bearer {alice['access_token']}"}

        # Create two duplicate-looking land records (different punctuation, same normalized survey/district)
        rec1 = client.post(
            "/api/v1/citizen/records",
            headers=headers,
            json={
                "survey_number": "301/4A",
                "title": "Velachery Primary Plot",
                "state": "Tamil Nadu",
                "district": "Chennai",
                "taluk": "Velachery",
                "village": "Velachery",
                "extent_acres": 1.25,
                "land_type": "residential",
                "ownership_summary": "Kavitha N",
                "geometry": "POLYGON((80.210 12.970, 80.215 12.970, 80.215 12.975, 80.210 12.975, 80.210 12.970))",
            },
        )
        assert rec1.status_code == 201
        id1 = rec1.json()["id"]

        rec2 = client.post(
            "/api/v1/citizen/records",
            headers=headers,
            json={
                "survey_number": "S.F.No. 301-4A",
                "title": "Velachery Duplicate Entry",
                "state": "Tamil Nadu",
                "district": "Chennai",
                "taluk": "Velachery",
                "village": "Velachery",
                "extent_acres": 1.25,
                "land_type": "residential",
                "ownership_summary": "Kavitha N",
                "geometry": "POLYGON((80.213 12.972, 80.218 12.972, 80.218 12.977, 80.213 12.977, 80.213 12.972))",
            },
        )
        assert rec2.status_code == 201
        id2 = rec2.json()["id"]

        # 1. GeoJSON import & coordinate bounds validation
        bad_geo = client.post(
            "/api/v1/gis/import/geojson",
            headers=headers,
            json={
                "geojson": {
                    "type": "Polygon",
                    "coordinates": [[[200.0, 12.0], [201.0, 12.0], [201.0, 13.0], [200.0, 12.0]]],
                }
            },
        )
        assert bad_geo.status_code == 422

        good_geo = client.post(
            "/api/v1/gis/import/geojson",
            headers=headers,
            json={
                "declared_acres": 1.25,
                "geojson": {
                    "type": "Feature",
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[[80.210, 12.970], [80.211, 12.970], [80.211, 12.971], [80.210, 12.971], [80.210, 12.970]]],
                    },
                },
            },
        )
        assert good_geo.status_code == 200
        assert good_geo.json()["projected_metrics"]["is_valid"] is True

        # 2. Spatial distance, point-in-polygon, intersection
        dist_res = client.post(
            "/api/v1/gis/tools/distance",
            headers=headers,
            json={"lat1": 12.970, "lng1": 80.210, "lat2": 12.975, "lng2": 80.215},
        )
        assert dist_res.status_code == 200
        assert dist_res.json()["boundary_distance_meters"] > 700

        pip_res = client.post(
            "/api/v1/gis/tools/point-in-polygon",
            headers=headers,
            json={"lat": 12.972, "lng": 80.212},
        )
        assert pip_res.status_code == 200
        assert pip_res.json()["inside_target_polygon"] is True
        assert len(pip_res.json()["matched_parcels"]) >= 1

        inter_res = client.post(
            "/api/v1/gis/tools/intersection",
            headers=headers,
            json={"parcel_id_a": id1, "parcel_id_b": id2},
        )
        assert inter_res.status_code == 200
        assert inter_res.json()["intersects"] is True
        assert inter_res.json()["intersection_area_sq_meters"] > 0

        # 3. Record duplicate detection + Safe Merge
        dup_scan = client.post("/api/v1/records/duplicates/scan", headers=headers)
        assert dup_scan.status_code == 200
        cands = dup_scan.json()
        assert len(cands) == 1
        cand_id = cands[0]["id"]
        assert cands[0]["review_status"] == "pending_review"

        merge_res = client.post(
            f"/api/v1/records/duplicates/{cand_id}/review",
            headers=headers,
            json={
                "action": "merge_into_primary",
                "primary_record_id": id1,
                "notes": "Same parcel entered twice with S.F.No prefix.",
            },
        )
        assert merge_res.status_code == 200
        assert merge_res.json()["review_status"] == "merged"

        active_list = client.get("/api/v1/records", headers=headers).json()
        assert active_list["total"] == 1
        assert active_list["items"][0]["id"] == id1


def test_ai_assistant_privacy_isolation_unit_conversion_and_rag(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app = _setup_app(tmp_path, monkeypatch, "p6_ai.db")
    with TestClient(app) as client:
        alice = _register_login(client, full_name="Selvi R", email="selvi.p6@example.com")
        bob = _register_login(client, full_name="Ravi K", email="ravi.p6@example.com")
        a_h = {"Authorization": f"Bearer {alice['access_token']}"}
        b_h = {"Authorization": f"Bearer {bob['access_token']}"}

        status_res = client.get("/api/v1/ai/status", headers=a_h)
        assert status_res.status_code == 200
        assert status_res.json()["offline_rag_ready"] is True
        assert "gemini_api_key" not in status_res.text

        # Create Alice-private record
        client.post(
            "/api/v1/citizen/records",
            headers=a_h,
            json={
                "survey_number": "TN-TRY-77/2B",
                "title": "Selvi Irrigated Plot",
                "state": "Tamil Nadu",
                "district": "Tiruchirappalli",
                "taluk": "Srirangam",
                "village": "Thiruverumbur",
                "extent_acres": 2.5,
                "land_type": "agricultural",
                "ownership_summary": "Selvi R",
            },
        )

        # Query both unit conversion + my private records locally + Patta explanation
        chat_res = client.post(
            "/api/v1/ai/chat",
            headers=a_h,
            json={
                "message": "Convert 2.5 acres to cent and show my land records and what Patta means.",
                "language": "en",
                "include_my_records_locally": True,
                "use_external_ai": True,
            },
        )
        assert chat_res.status_code == 200
        body = chat_res.json()
        assert body["private_records_processed_locally_only"] is True
        assert body["external_ai_received_private_data"] is False
        assert "250.00" in body["assistant_message"]["content"]
        assert "TN-TRY-77/2B" in body["assistant_message"]["content"]
        assert "eservices.tn.gov.in" in str(body["assistant_message"]["source_references"])

        conv_id = body["conversation_id"]
        # Cross-user conversation isolation
        assert client.get(f"/api/v1/ai/conversations/{conv_id}", headers=b_h).status_code == 403

        # Tamil query verification
        ta_res = client.post(
            "/api/v1/ai/chat",
            headers=a_h,
            json={"message": "பட்டா மற்றும் சிட்டா என்றால் என்ன?", "language": "ta"},
        )
        assert ta_res.status_code == 200
        assert "பட்டா" in ta_res.json()["assistant_message"]["content"]


def test_gemini_graceful_fallback_privacy_guard_and_supabase_s3_path_style(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import httpx
    from app.services import ai_assistant_service
    from app.services.document_storage_service import S3CompatibleDocumentStorage

    app = _setup_app(tmp_path, monkeypatch, "p6_gemini_fallback.db")
    monkeypatch.setenv("GEMINI_API_KEY", "dummy-test-key-never-logged")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.setenv("AI_EXTERNAL_ENABLED", "true")
    get_settings.cache_clear()

    with TestClient(app) as client:
        alice = _register_login(client, full_name="Meena V", email="meena.p6@example.com")
        a_h = {"Authorization": f"Bearer {alice['access_token']}"}

        status_res = client.get("/api/v1/ai/status", headers=a_h)
        assert status_res.status_code == 200
        status_json = status_res.json()
        assert status_json["external_ai_configured"] is True
        assert status_json["model"] == "gemini-3.5-flash-lite"
        assert "dummy-test-key-never-logged" not in status_res.text

        # 1. Quota exhaustion (HTTP 429) falls back gracefully to Offline RAG
        async def fake_post_429(*_args, **_kwargs):  # type: ignore[no-untyped-def]
            return httpx.Response(status_code=429, json={"error": {"code": 429, "message": "Quota exceeded"}})

        monkeypatch.setattr(httpx.AsyncClient, "post", fake_post_429)
        res_429 = client.post(
            "/api/v1/ai/chat",
            headers=a_h,
            json={"message": "What is an Encumbrance Certificate?", "language": "en", "use_external_ai": True},
        )
        assert res_429.status_code == 200
        assert res_429.json()["provider_used"] == "offline_rag"
        assert "Encumbrance" in res_429.json()["assistant_message"]["content"]

        # 2. Network timeout falls back gracefully to Offline RAG
        async def fake_post_timeout(*_args, **_kwargs):  # type: ignore[no-untyped-def]
            raise httpx.ConnectTimeout("timeout")

        monkeypatch.setattr(httpx.AsyncClient, "post", fake_post_timeout)
        res_to = client.post(
            "/api/v1/ai/chat",
            headers=a_h,
            json={"message": "வில்லங்கச் சான்றிதழ் என்றால் என்ன?", "language": "ta", "use_external_ai": True},
        )
        assert res_to.status_code == 200
        assert res_to.json()["provider_used"] == "offline_rag"

        # 3. Private record / document trigger NEVER calls Gemini helper
        called = False

        async def fail_if_called(**_kwargs):  # type: ignore[no-untyped-def]
            nonlocal called
            called = True
            return "should never run"

        monkeypatch.setattr(ai_assistant_service, "_call_gemini_general_knowledge", fail_if_called)
        priv_res = client.post(
            "/api/v1/ai/chat",
            headers=a_h,
            json={"message": "Summarize document #1 and check my records", "language": "en", "use_external_ai": True},
        )
        assert priv_res.status_code == 200
        assert called is False
        assert priv_res.json()["private_records_processed_locally_only"] is True
        assert priv_res.json()["external_ai_received_private_data"] is False

    # 4. Supabase Storage S3 path-style addressing verification (with mocked boto3/botocore for host venvs)
    import sys
    import types

    captured_kwargs: dict = {}

    class _FakeConfig:
        def __init__(self, **kwargs):  # type: ignore[no-untyped-def]
            self.kwargs = kwargs

    fake_boto3 = types.ModuleType("boto3")

    def _fake_client(service: str, **kwargs):  # type: ignore[no-untyped-def]
        captured_kwargs["service"] = service
        captured_kwargs.update(kwargs)
        return types.SimpleNamespace(**kwargs)

    fake_boto3.client = _fake_client  # type: ignore[attr-defined]
    fake_botocore = types.ModuleType("botocore")
    fake_botocore_config = types.ModuleType("botocore.config")
    fake_botocore_config.Config = _FakeConfig  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)
    monkeypatch.setitem(sys.modules, "botocore", fake_botocore)
    monkeypatch.setitem(sys.modules, "botocore.config", fake_botocore_config)

    S3CompatibleDocumentStorage(
        bucket="landtrace-documents",
        endpoint_url="https://exampleproj.supabase.co/storage/v1/s3",
        region="ap-south-1",
        access_key_id="dummy-id",
        secret_access_key="dummy-secret",
    )
    assert captured_kwargs["service"] == "s3"
    assert captured_kwargs["config"].kwargs == {"s3": {"addressing_style": "path"}}
