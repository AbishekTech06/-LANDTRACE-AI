import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_application

PROD_ORIGIN = "https://landtrace-ai.vercel.app"


def test_settings_cors_normalization_and_production_origin() -> None:
    prod_settings = Settings(
        app_env="production",
        jwt_secret_key="a" * 40,
        cors_origins="https://landtrace-ai.vercel.app/, http://localhost:5173 ",
    )
    assert prod_settings.cors_origins == [
        PROD_ORIGIN,
        "http://localhost:5173",
    ]
    assert "*" not in prod_settings.cors_origins

    prod_auto = Settings(
        app_env="production",
        jwt_secret_key="a" * 40,
        cors_origins="http://localhost:5173",
    )
    assert PROD_ORIGIN in prod_auto.cors_origins


def test_settings_rejects_wildcard_cors_with_credentials() -> None:
    with pytest.raises(ValueError, match="Wildcard '\\*' cannot be used"):
        Settings(cors_origins="*")


def test_options_preflight_login_and_register_production_origin() -> None:
    app = create_application()
    with TestClient(app) as client:
        for path in ("/api/v1/auth/login", "/api/v1/auth/register"):
            res = client.options(
                path,
                headers={
                    "Origin": PROD_ORIGIN,
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "content-type, authorization",
                },
            )
            assert res.status_code == 200
            assert res.headers.get("access-control-allow-origin") == PROD_ORIGIN
            assert res.headers.get("access-control-allow-credentials") == "true"
            allowed_methods = res.headers.get("access-control-allow-methods", "")
            assert "POST" in allowed_methods and "OPTIONS" in allowed_methods
            allowed_headers = res.headers.get("access-control-allow-headers", "").lower()
            assert "authorization" in allowed_headers
            assert "content-type" in allowed_headers

        disallowed = client.options(
            "/api/v1/auth/login",
            headers={
                "Origin": "https://untrusted.example.com",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert disallowed.headers.get("access-control-allow-origin") is None

        health = client.get("/api/v1/health", headers={"Origin": PROD_ORIGIN})
        assert health.status_code == 200
        assert health.headers.get("access-control-allow-origin") == PROD_ORIGIN
        assert health.headers.get("access-control-allow-credentials") == "true"
        assert health.headers.get("x-content-type-options") == "nosniff"
        assert health.headers.get("x-frame-options") == "DENY"
