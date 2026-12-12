from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select

from app.core.config import get_settings
from app.core.security import verify_password
from app.db.session import get_engine, get_session_factory, reset_db_state
from app.main import create_application
from app.models.user import User, UserRole, VerificationStatus

STRONG_PASSWORD = "LandTrace#2026Auth!"
NEW_STRONG_PASSWORD = "UpdatedGeo#2026Pass!"


def _make_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, name: str = "auth_test.db"):
    db_file = tmp_path / name
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-only-ephemeral-signing-key-with-sufficient-entropy-64bytes")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("ALLOW_SQLITE_FALLBACK", "true")
    reset_db_state()
    get_settings.cache_clear()
    return create_application(), db_file


def test_alembic_migrations_upgrade_and_downgrade(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_file = tmp_path / "alembic_test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    reset_db_state()
    get_settings.cache_clear()

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)

    command.upgrade(alembic_cfg, "head")
    inspector = inspect(get_engine())
    tables = set(inspector.get_table_names())
    assert {"parcels", "users", "refresh_tokens", "password_reset_tokens"}.issubset(tables)

    command.downgrade(alembic_cfg, "base")
    inspector_after = inspect(get_engine())
    tables_after = set(inspector_after.get_table_names())
    assert "users" not in tables_after
    assert "parcels" not in tables_after


def test_registration_role_governance_and_validation(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    app, _ = _make_client(tmp_path, monkeypatch)

    with TestClient(app) as client:
        # 1. Invalid registration cases
        bad_terms = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Aarav Sharma",
                "email": "aarav@example.gov.in",
                "mobile_number": "+919876543210",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Karnataka",
                "district": "Bengaluru Urban",
                "account_type": "citizen",
                "terms_accepted": False,
            },
        )
        assert bad_terms.status_code == 422

        weak_pw = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Aarav Sharma",
                "email": "aarav@example.gov.in",
                "mobile_number": "9876543210",
                "password": "weak",
                "confirm_password": "weak",
                "state": "Karnataka",
                "district": "Bengaluru Urban",
                "account_type": "citizen",
                "terms_accepted": True,
            },
        )
        assert weak_pw.status_code == 422

        # 2. Citizen registration succeeds with verified citizen role
        citizen_res = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Meera Nair",
                "email": "Meera.Nair@Example.com",
                "mobile_number": "+91 98765-43210",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Kerala",
                "district": "Ernakulam",
                "account_type": "citizen",
                "terms_accepted": True,
            },
        )
        assert citizen_res.status_code == 201
        citizen = citizen_res.json()["user"]
        assert citizen["email"] == "meera.nair@example.com"
        assert citizen["role"] == "citizen"
        assert citizen["verification_status"] == "verified"

        # 3. Duplicate email rejected
        dup_res = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Meera Duplicate",
                "email": "meera.nair@example.com",
                "mobile_number": "9876543210",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Kerala",
                "district": "Ernakulam",
                "account_type": "citizen",
                "terms_accepted": True,
            },
        )
        assert dup_res.status_code == 409

        # 4. Self-registering as Revenue Officer / Administrator does NOT grant privilege
        officer_req = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Vikram Deshmukh",
                "email": "vikram.officer@example.com",
                "mobile_number": "9876501234",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Maharashtra",
                "district": "Pune",
                "account_type": "revenue_officer",
                "terms_accepted": True,
            },
        )
        assert officer_req.status_code == 201
        officer_user = officer_req.json()["user"]
        assert officer_user["role"] == "citizen"
        assert officer_user["requested_role"] == "revenue_officer"
        assert officer_user["verification_status"] == "pending_verification"

        # Verify Argon2id password hash stored in DB (not plaintext)
        db = get_session_factory()()
        try:
            db_user = db.scalar(select(User).where(User.email == "vikram.officer@example.com"))
            assert db_user is not None
            assert db_user.password_hash != STRONG_PASSWORD
            assert db_user.password_hash.startswith("$argon2")
            assert verify_password(STRONG_PASSWORD, db_user.password_hash)
        finally:
            db.close()


def test_login_refresh_rotation_logout_and_profile(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    app, _ = _make_client(tmp_path, monkeypatch)

    with TestClient(app) as client:
        client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Priya Menon",
                "email": "priya@landtrace.example.com",
                "mobile_number": "9811122233",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Tamil Nadu",
                "district": "Chennai",
                "account_type": "citizen",
                "terms_accepted": True,
            },
        )

        # Wrong password rejected
        bad_login = client.post(
            "/api/v1/auth/login",
            json={"email": "priya@landtrace.example.com", "password": "WrongPassword1!"},
        )
        assert bad_login.status_code == 401

        # Valid login with remember_me
        login_res = client.post(
            "/api/v1/auth/login",
            json={
                "email": "priya@landtrace.example.com",
                "password": STRONG_PASSWORD,
                "remember_me": True,
            },
        )
        assert login_res.status_code == 200
        tokens = login_res.json()
        access_1 = tokens["access_token"]
        refresh_1 = tokens["refresh_token"]
        assert tokens["token_type"] == "bearer"
        assert tokens["user"]["email"] == "priya@landtrace.example.com"

        # Profile fetch & update
        me_res = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {access_1}"})
        assert me_res.status_code == 200
        assert me_res.json()["district"] == "Chennai"

        patch_res = client.patch(
            "/api/v1/users/me",
            headers={"Authorization": f"Bearer {access_1}"},
            json={"district": "Coimbatore"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["district"] == "Coimbatore"

        # Refresh token rotation
        refresh_res = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_1})
        assert refresh_res.status_code == 200
        refresh_2 = refresh_res.json()["refresh_token"]
        assert refresh_2 != refresh_1

        # Reusing rotated refresh_1 triggers reuse protection & revokes refresh_2 as well
        reuse_res = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_1})
        assert reuse_res.status_code == 401

        revoked_chain_res = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_2})
        assert revoked_chain_res.status_code == 401

        # Re-login and test explicit logout
        login_2 = client.post(
            "/api/v1/auth/login",
            json={"email": "priya@landtrace.example.com", "password": STRONG_PASSWORD},
        ).json()
        logout_res = client.post(
            "/api/v1/auth/logout",
            json={"refresh_token": login_2["refresh_token"]},
        )
        assert logout_res.status_code == 200
        after_logout = client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": login_2["refresh_token"]},
        )
        assert after_logout.status_code == 401


def test_forgot_and_reset_password_workflow(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    app, _ = _make_client(tmp_path, monkeypatch)

    with TestClient(app) as client:
        client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Rohan Kulkarni",
                "email": "rohan@landtrace.example.com",
                "mobile_number": "9822233344",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Maharashtra",
                "district": "Nagpur",
                "account_type": "citizen",
                "terms_accepted": True,
            },
        )

        # Unknown email returns generic 200 without dev_reset_token
        unknown_res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "nobody@landtrace.example.com"},
        )
        assert unknown_res.status_code == 200
        assert unknown_res.json()["dev_reset_token"] is None

        # Known email issues reset token
        forgot_res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "rohan@landtrace.example.com"},
        )
        assert forgot_res.status_code == 200
        reset_token = forgot_res.json()["dev_reset_token"]
        assert reset_token is not None

        # Reset password succeeds
        reset_res = client.post(
            "/api/v1/auth/reset-password",
            json={
                "token": reset_token,
                "new_password": NEW_STRONG_PASSWORD,
                "confirm_password": NEW_STRONG_PASSWORD,
            },
        )
        assert reset_res.status_code == 200

        # Old password no longer works; new password succeeds
        old_login = client.post(
            "/api/v1/auth/login",
            json={"email": "rohan@landtrace.example.com", "password": STRONG_PASSWORD},
        )
        assert old_login.status_code == 401

        new_login = client.post(
            "/api/v1/auth/login",
            json={"email": "rohan@landtrace.example.com", "password": NEW_STRONG_PASSWORD},
        )
        assert new_login.status_code == 200

        # Reusing reset token is rejected
        reuse_reset = client.post(
            "/api/v1/auth/reset-password",
            json={
                "token": reset_token,
                "new_password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
            },
        )
        assert reuse_reset.status_code == 400


def test_rbac_enforcement_and_admin_verification(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    app, _ = _make_client(tmp_path, monkeypatch)

    with TestClient(app) as client:
        # Register an officer applicant and an admin account (both start as citizen)
        applicant = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Kavita Rao",
                "email": "kavita@landtrace.example.com",
                "mobile_number": "9833344455",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Telangana",
                "district": "Hyderabad",
                "account_type": "revenue_officer",
                "terms_accepted": True,
            },
        ).json()["user"]

        client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Chief Admin",
                "email": "admin@landtrace.example.com",
                "mobile_number": "9844455566",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
                "state": "Delhi",
                "district": "New Delhi",
                "account_type": "administrator",
                "terms_accepted": True,
            },
        )

        # Applicant cannot access officer or admin routes
        applicant_tokens = client.post(
            "/api/v1/auth/login",
            json={"email": "kavita@landtrace.example.com", "password": STRONG_PASSWORD},
        ).json()
        assert (
            client.get(
                "/api/v1/users/officer/jurisdiction",
                headers={"Authorization": f"Bearer {applicant_tokens['access_token']}"},
            ).status_code
            == 403
        )
        assert (
            client.get(
                "/api/v1/users/admin/pending-verifications",
                headers={"Authorization": f"Bearer {applicant_tokens['access_token']}"},
            ).status_code
            == 403
        )

        # Simulate out-of-band verified Administrator bootstrap in DB
        db = get_session_factory()()
        try:
            admin_row = db.scalar(select(User).where(User.email == "admin@landtrace.example.com"))
            assert admin_row is not None
            admin_row.role = UserRole.ADMINISTRATOR.value
            admin_row.verification_status = VerificationStatus.VERIFIED.value
            db.commit()
        finally:
            db.close()

        admin_tokens = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@landtrace.example.com", "password": STRONG_PASSWORD},
        ).json()
        admin_headers = {"Authorization": f"Bearer {admin_tokens['access_token']}"}

        pending = client.get("/api/v1/users/admin/pending-verifications", headers=admin_headers)
        assert pending.status_code == 200
        assert any(u["email"] == "kavita@landtrace.example.com" for u in pending.json())

        # Admin verifies & promotes Kavita to Revenue Officer
        promote = client.patch(
            f"/api/v1/users/admin/{applicant['id']}/role",
            headers=admin_headers,
            json={"role": "revenue_officer", "verification_status": "verified"},
        )
        assert promote.status_code == 200
        assert promote.json()["role"] == "revenue_officer"

        # Newly issued token grants officer jurisdiction access
        officer_tokens = client.post(
            "/api/v1/auth/login",
            json={"email": "kavita@landtrace.example.com", "password": STRONG_PASSWORD},
        ).json()
        jurisdiction = client.get(
            "/api/v1/users/officer/jurisdiction",
            headers={"Authorization": f"Bearer {officer_tokens['access_token']}"},
        )
        assert jurisdiction.status_code == 200
        assert jurisdiction.json()["clearance"] == "authorized"
