from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import create_app


def test_production_startup_defaults():
    settings = Settings()
    assert settings.host == "0.0.0.0"
    assert settings.port == 8000
    assert settings.workers == 1
    assert settings.reload is False


def test_security_headers_and_cors_allow_authorization(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "geolocation=()" in response.headers["permissions-policy"]
    assert response.headers["cache-control"] == "no-store"

    preflight = client.options(
        "/api/v1/zones",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "Content-Type, Authorization",
        },
    )
    assert preflight.status_code == 200
    assert "authorization" in preflight.headers["access-control-allow-headers"].lower()


def test_production_auth_enforced_for_organizer_and_mutations_while_visitor_stays_public(
    monkeypatch,
):
    monkeypatch.setenv("FESTISENSE_ENVIRONMENT", "production")
    monkeypatch.setenv("FESTISENSE_ORGANIZER_API_TOKEN", "test-organizer-secret-token")
    get_settings.cache_clear()
    try:
        with TestClient(create_app()) as prod_client:
            # Docs disabled and HSTS enabled in production
            docs_resp = prod_client.get("/docs")
            assert docs_resp.status_code == 404
            health = prod_client.get("/api/health")
            assert health.status_code == 200
            assert "max-age=31536000" in health.headers["strict-transport-security"]

            # Visitor endpoints remain publicly accessible without organizer token
            assert prod_client.get("/api/v1/visitor/summary").status_code == 200
            assert prod_client.get("/api/v1/visitor/places").status_code == 200
            assert prod_client.get("/api/v1/visitor/accessibility").status_code == 200
            nav = prod_client.post(
                "/api/v1/visitor/navigation",
                json={
                    "origin_id": "gate-a",
                    "destination_id": "food-court",
                    "preference": "accessibility",
                    "accessibility_mode": True,
                    "max_alternatives": 3,
                },
            )
            assert nav.status_code == 200

            # Organizer & mutating endpoints reject missing or wrong Bearer token
            assert prod_client.get("/api/v1/zones").status_code == 401
            assert prod_client.get("/api/v1/analytics/dashboard").status_code == 401
            assert (
                prod_client.patch(
                    "/api/v1/zones/zone-food-court",
                    json={"diversion_active": True},
                ).status_code
                == 401
            )
            assert (
                prod_client.post(
                    "/api/v1/zones/zone-food-court/occupancy",
                    json={"occupancy": 2000},
                    headers={"Authorization": "Bearer wrong-token"},
                ).status_code
                == 401
            )
            assert (
                prod_client.post(
                    "/api/v1/incidents",
                    json={
                        "type": "Crowd congestion",
                        "zone_id": "zone-food-court",
                        "sector_detail": "Row 1",
                        "priority": "High",
                        "description": "Unauthorized test",
                        "assigned_staff": "Ops",
                    },
                ).status_code
                == 401
            )

            # Valid organizer Bearer token succeeds
            auth_headers = {"Authorization": "Bearer test-organizer-secret-token"}
            assert prod_client.get("/api/v1/zones", headers=auth_headers).status_code == 200
            patched = prod_client.patch(
                "/api/v1/zones/zone-food-court",
                headers=auth_headers,
                json={"diversion_active": True},
            )
            assert patched.status_code == 200
            assert patched.json()["diversion_active"] is True
    finally:
        get_settings.cache_clear()


def test_production_auth_fails_closed_when_token_unconfigured(monkeypatch):
    monkeypatch.setenv("FESTISENSE_ENVIRONMENT", "production")
    monkeypatch.setenv("FESTISENSE_ORGANIZER_API_TOKEN", "")
    get_settings.cache_clear()
    try:
        with TestClient(create_app()) as prod_client:
            resp = prod_client.get("/api/v1/zones")
            assert resp.status_code == 503
    finally:
        get_settings.cache_clear()
