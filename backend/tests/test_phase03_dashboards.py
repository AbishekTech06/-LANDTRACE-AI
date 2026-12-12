from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select

from app.core.config import get_settings
from app.db.session import get_engine, get_session_factory, reset_db_state
from app.main import create_application
from app.models.user import User, UserRole, VerificationStatus

STRONG_PASSWORD = "LandTrace#2026Auth!"


def _setup_app(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, name: str = "phase03_test.db"):
    db_file = tmp_path / name
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("JWT_SECRET_KEY", "phase03-test-secret-key-with-more-than-32-bytes")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("ALLOW_SQLITE_FALLBACK", "true")
    reset_db_state()
    get_settings.cache_clear()
    return create_application()


def _register_and_login(
    client: TestClient,
    *,
    full_name: str,
    email: str,
    state: str = "Karnataka",
    district: str = "Bengaluru Urban",
    account_type: str = "citizen",
) -> dict:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "mobile_number": "+919876543210",
            "password": STRONG_PASSWORD,
            "confirm_password": STRONG_PASSWORD,
            "state": state,
            "district": district,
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


def test_phase03_alembic_migration_tables(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_file = tmp_path / "alembic_p3.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    reset_db_state()
    get_settings.cache_clear()

    backend_dir = Path(__file__).resolve().parents[1]
    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    cfg.set_main_option("sqlalchemy.url", db_url)

    command.upgrade(cfg, "head")
    tables = set(inspect(get_engine()).get_table_names())
    assert {
        "land_records",
        "land_documents",
        "verification_requests",
        "officer_assignments",
        "notifications",
        "audit_logs",
    }.issubset(tables)


def test_citizen_data_isolation_and_document_workflow(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app = _setup_app(tmp_path, monkeypatch, "isolation.db")

    with TestClient(app) as client:
        alice = _register_and_login(
            client, full_name="Alice Citizen", email="alice@example.com"
        )
        bob = _register_and_login(
            client, full_name="Bob Citizen", email="bob@example.com"
        )

        alice_headers = {"Authorization": f"Bearer {alice['access_token']}"}
        bob_headers = {"Authorization": f"Bearer {bob['access_token']}"}

        # Alice creates a personal land record
        create_res = client.post(
            "/api/v1/citizen/records",
            headers=alice_headers,
            json={
                "survey_number": "KA-BLR-901/A",
                "title": "Alice Private Orchard",
                "state": "Karnataka",
                "district": "Bengaluru Urban",
                "taluk": "Yelahanka",
                "village": "Jakkur",
                "extent_acres": 3.25,
                "land_type": "agricultural",
                "ownership_summary": "Alice Citizen · Sole Owner",
            },
        )
        assert create_res.status_code == 201
        record_id = create_res.json()["id"]

        # Alice attaches supporting document metadata
        doc_res = client.post(
            f"/api/v1/citizen/records/{record_id}/documents",
            headers=alice_headers,
            json={
                "document_type": "rtc_pahani",
                "file_name": "alice_rtc.pdf",
                "file_size_bytes": 124000,
                "declared_owner": "Alice Citizen",
                "declared_area_acres": 3.25,
                "registration_year": 2025,
            },
        )
        assert doc_res.status_code == 201
        assert doc_res.json()["comparison_status"] == "matched"

        # Alice dashboard reflects 1 parcel, 1 doc, 1 pending application
        alice_dash = client.get("/api/v1/citizen/dashboard", headers=alice_headers)
        assert alice_dash.status_code == 200
        stats = alice_dash.json()
        assert stats["total_registered_parcels"] == 1
        assert stats["uploaded_documents"] == 1
        assert stats["pending_applications"] == 1

        # Bob cannot view Alice's record, upload to it, or see it in his list/GIS non-demo view
        assert (
            client.get(f"/api/v1/citizen/records/{record_id}", headers=bob_headers).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/citizen/records/{record_id}/documents",
                headers=bob_headers,
                json={
                    "document_type": "sale_deed",
                    "file_name": "intrusion.pdf",
                    "declared_owner": "Bob",
                    "declared_area_acres": 3.25,
                },
            ).status_code
            == 403
        )
        bob_records = client.get("/api/v1/citizen/records", headers=bob_headers).json()
        assert bob_records["total"] == 0

        bob_gis_private = client.get(
            "/api/v1/gis/parcels?include_demo=false", headers=bob_headers
        ).json()
        assert len(bob_gis_private) == 0

        # Bob CAN view synthetic demonstration parcels marked is_synthetic_demo=True
        bob_gis_demo = client.get(
            "/api/v1/gis/parcels?include_demo=true", headers=bob_headers
        ).json()
        assert len(bob_gis_demo) >= 6
        assert all(p["is_synthetic_demo"] is True for p in bob_gis_demo)


def test_role_permissions_officer_workspace_and_admin_controls(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app = _setup_app(tmp_path, monkeypatch, "rbac_dashboards.db")

    with TestClient(app) as client:
        citizen = _register_and_login(
            client, full_name="Ravi Citizen", email="ravi@example.com"
        )
        officer_1 = _register_and_login(
            client,
            full_name="Officer One",
            email="officer1@example.com",
            account_type="revenue_officer",
        )
        officer_2 = _register_and_login(
            client,
            full_name="Officer Two",
            email="officer2@example.com",
            account_type="revenue_officer",
        )
        admin = _register_and_login(
            client,
            full_name="Root Admin",
            email="admin@example.com",
            account_type="administrator",
        )

        # Promote Admin and Officer 1 in DB; leave Officer 2 pending initially, then promote via Admin API!
        db = get_session_factory()()
        try:
            for email_addr, target_role in [
                ("admin@example.com", UserRole.ADMINISTRATOR.value),
                ("officer1@example.com", UserRole.REVENUE_OFFICER.value),
            ]:
                row = db.scalar(select(User).where(User.email == email_addr))
                assert row is not None
                row.role = target_role
                row.verification_status = VerificationStatus.VERIFIED.value
            db.commit()
        finally:
            db.close()

        # Re-login to refresh JWT role claims
        officer_1 = client.post(
            "/api/v1/auth/login",
            json={"email": "officer1@example.com", "password": STRONG_PASSWORD},
        ).json()
        admin = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@example.com", "password": STRONG_PASSWORD},
        ).json()

        citizen_h = {"Authorization": f"Bearer {citizen['access_token']}"}
        off1_h = {"Authorization": f"Bearer {officer_1['access_token']}"}
        admin_h = {"Authorization": f"Bearer {admin['access_token']}"}

        # Citizen blocked from Officer and Admin dashboards
        assert client.get("/api/v1/officer/dashboard", headers=citizen_h).status_code == 403
        assert client.get("/api/v1/admin/dashboard", headers=citizen_h).status_code == 403

        # Officer blocked from Admin endpoints
        assert client.get("/api/v1/admin/dashboard", headers=off1_h).status_code == 403
        assert client.get("/api/v1/admin/users", headers=off1_h).status_code == 403

        # Admin authorizes Officer 2 via Admin Control Center endpoint
        auth_res = client.patch(
            f"/api/v1/admin/users/{officer_2['user']['id']}/authorization",
            headers=admin_h,
            json={
                "role": "revenue_officer",
                "verification_status": "verified",
                "is_active": True,
            },
        )
        assert auth_res.status_code == 200
        assert auth_res.json()["role"] == "revenue_officer"

        officer_2 = client.post(
            "/api/v1/auth/login",
            json={"email": "officer2@example.com", "password": STRONG_PASSWORD},
        ).json()
        off2_h = {"Authorization": f"Bearer {officer_2['access_token']}"}

        # Citizen submits a parcel + mismatched document
        rec = client.post(
            "/api/v1/citizen/records",
            headers=citizen_h,
            json={
                "survey_number": "KA-BLR-777/Z",
                "title": "Ravi North Field",
                "state": "Karnataka",
                "district": "Bengaluru Urban",
                "taluk": "Anekal",
                "village": "Sarjapur",
                "extent_acres": 5.0,
                "land_type": "agricultural",
                "ownership_summary": "Ravi Citizen · Khata 11",
            },
        ).json()
        client.post(
            f"/api/v1/citizen/records/{rec['id']}/documents",
            headers=citizen_h,
            json={
                "document_type": "sale_deed",
                "file_name": "ravi_deed.pdf",
                "declared_owner": "Ravi Citizen",
                "declared_area_acres": 5.8,
                "registration_year": 2024,
            },
        )

        # Officer 1 sees the queue, claims the case, inspects comparison workspace, and approves
        queue = client.get(
            "/api/v1/officer/verifications?q=KA-BLR-777/Z", headers=off1_h
        ).json()
        assert queue["total"] == 1
        req_id = queue["items"][0]["id"]

        claim_res = client.post(f"/api/v1/officer/verifications/{req_id}/claim", headers=off1_h)
        assert claim_res.status_code == 200
        assert claim_res.json()["status"] == "in_review"

        # Officer 2 cannot access or decide a case assigned to Officer 1
        assert (
            client.get(f"/api/v1/officer/verifications/{req_id}", headers=off2_h).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/officer/verifications/{req_id}/decision",
                headers=off2_h,
                json={"action": "approve", "review_comments": "Unauthorized takeover"},
            ).status_code
            == 403
        )

        # Officer 1 inspects field comparisons & approves with comment
        workspace = client.get(
            f"/api/v1/officer/verifications/{req_id}", headers=off1_h
        ).json()
        extent_cmp = next(
            c for c in workspace["field_comparisons"] if c["field_name"] == "Land Extent (Acres)"
        )
        assert extent_cmp["matches"] is False

        decision = client.post(
            f"/api/v1/officer/verifications/{req_id}/decision",
            headers=off1_h,
            json={
                "action": "approve",
                "review_comments": "Survey boundary verified against district register.",
            },
        )
        assert decision.status_code == 200
        assert decision.json()["status"] == "approved"

        # Citizen receives notification and can mark it read
        notifs = client.get("/api/v1/notifications", headers=citizen_h).json()
        assert notifs["total"] >= 2
        unread_id = notifs["items"][0]["id"]
        mark_read = client.patch(f"/api/v1/notifications/{unread_id}/read", headers=citizen_h)
        assert mark_read.status_code == 200
        assert mark_read.json()["is_read"] is True

        # Admin audit log and analytics reflect the recorded governance activity
        audits = client.get(
            "/api/v1/admin/audit-logs?action=VERIFICATION_APPROVED", headers=admin_h
        ).json()
        assert audits["total"] >= 1

        analytics = client.get("/api/v1/gis/analytics", headers=admin_h).json()
        assert analytics["total_records"] >= 7
        assert len(analytics["district_records"]) >= 5
