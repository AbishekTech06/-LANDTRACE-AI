from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable

from app.core.config import Settings
from app.db.init_db import init_db
from app.db.session import configure_database, reset_db_state
from app.main import create_application
from app.models.parcel import Parcel


def test_sqlite_fallback_when_postgres_unreachable(tmp_path: Path) -> None:
    fallback_db = tmp_path / "fallback.db"
    settings = Settings(
        database_url="postgresql+psycopg://landtrace:wrong@127.0.0.1:59999/landtrace",
        allow_sqlite_fallback=True,
        sqlite_fallback_url=f"sqlite:///{fallback_db.as_posix()}",
        db_connect_timeout_seconds=1,
    )

    state = configure_database(settings)
    assert state.backend == "sqlite"
    assert state.fallback_active is True
    assert state.postgis_enabled is False
    assert state.fallback_reason is not None

    init_db(seed_defaults=True)
    assert fallback_db.exists()


def test_postgres_unreachable_raises_when_fallback_disabled() -> None:
    settings = Settings(
        database_url="postgresql+psycopg://landtrace:wrong@127.0.0.1:59999/landtrace",
        allow_sqlite_fallback=False,
        db_connect_timeout_seconds=1,
    )

    with pytest.raises(Exception):
        configure_database(settings)


def test_postgis_ddl_compilation() -> None:
    ddl = str(CreateTable(Parcel.__table__).compile(dialect=postgresql.dialect()))
    assert "geometry(GEOMETRY,4326)" in ddl


def test_health_and_parcel_roundtrip(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_file = tmp_path / "app_test.db"
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://landtrace:pw@127.0.0.1:59999/landtrace")
    monkeypatch.setenv("ALLOW_SQLITE_FALLBACK", "true")
    monkeypatch.setenv("SQLITE_FALLBACK_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("DB_CONNECT_TIMEOUT_SECONDS", "1")

    reset_db_state()
    app = create_application()

    with TestClient(app) as client:
        root_res = client.get("/")
        assert root_res.status_code == 200
        assert root_res.json()["service"] == "LandTrace AI"

        health_res = client.get("/api/v1/health")
        assert health_res.status_code == 200
        health = health_res.json()
        assert health["status"] == "healthy"
        assert health["database"]["backend"] == "sqlite"
        assert health["database"]["fallback_active"] is True
        assert health["database"]["default_srid"] == 4326
        assert health["architecture"]["parcel_count"] == 2

        unauth_res = client.get("/api/v1/parcels")
        assert unauth_res.status_code == 401

        client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Parcel Tester",
                "email": "parcel.tester@example.com",
                "mobile_number": "+919876543210",
                "password": "LandTrace#2026Auth!",
                "confirm_password": "LandTrace#2026Auth!",
                "state": "Tamil Nadu",
                "district": "Chennai",
                "account_type": "citizen",
                "terms_accepted": True,
            },
        )
        login_res = client.post(
            "/api/v1/auth/login",
            json={
                "email": "parcel.tester@example.com",
                "password": "LandTrace#2026Auth!",
                "remember_me": False,
            },
        )
        assert login_res.status_code == 200
        headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

        list_res = client.get("/api/v1/parcels", headers=headers)
        assert list_res.status_code == 200
        parcels = list_res.json()
        assert len(parcels) == 2
        assert parcels[0]["parcel_code"] == "LT-PAR-0001"
        assert parcels[0]["centroid_lat"] == pytest.approx(45.53, abs=1e-4)

        create_res = client.post(
            "/api/v1/parcels",
            headers=headers,
            json={
                "parcel_code": "LT-PAR-0003",
                "title": "Olympic Ridge Test Parcel",
                "region": "Olympic Sector 01",
                "area_hectares": 55.2,
                "ndvi_score": 0.72,
                "status": "verified",
                "geometry": "POLYGON((-123.5 47.8, -123.4 47.8, -123.4 47.9, -123.5 47.9, -123.5 47.8))",
            },
        )
        assert create_res.status_code == 201
        created = create_res.json()
        assert created["parcel_code"] == "LT-PAR-0003"
        assert created["centroid_lat"] == pytest.approx(47.85, abs=1e-4)

        dup_res = client.post(
            "/api/v1/parcels",
            headers=headers,
            json={
                "parcel_code": "LT-PAR-0003",
                "title": "Duplicate",
                "region": "Olympic Sector 01",
                "area_hectares": 10.0,
                "geometry": "POINT(-123.5 47.8)",
            },
        )
        assert dup_res.status_code == 409

        bad_wkt_res = client.post(
            "/api/v1/parcels",
            headers=headers,
            json={
                "parcel_code": "LT-PAR-BAD",
                "title": "Invalid Geometry",
                "region": "Nowhere",
                "area_hectares": 10.0,
                "geometry": "NOT_A_VALID_WKT",
            },
        )
        assert bad_wkt_res.status_code == 422


def test_normalize_postgres_url_encodes_unescaped_at_without_double_encoding() -> None:
    import urllib.parse
    from app.db.session import _normalize_postgres_url

    raw = "postgresql://postgres.projref:pass@04@aws-1-ap-northeast-2.pooler.supabase.com:5432/postgres?sslmode=require"
    normalized = _normalize_postgres_url(raw)
    parsed = urllib.parse.urlparse(normalized)
    assert parsed.scheme == "postgresql+psycopg"
    assert parsed.hostname == "aws-1-ap-northeast-2.pooler.supabase.com"
    assert parsed.port == 5432
    assert parsed.password == "pass%4004"

    # Must not double-encode an already properly encoded URL
    already_encoded = "postgresql+psycopg://postgres.projref:pass%4004@aws-1-ap-northeast-2.pooler.supabase.com:5432/postgres?sslmode=require"
    assert _normalize_postgres_url(already_encoded) == already_encoded
