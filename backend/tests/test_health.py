def test_health_and_docs_are_available(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "festisense-shared-backend",
        "mode": "simulated",
        "simulated": True,
    }
    assert client.get("/docs").status_code == 200


def test_cors_accepts_both_local_frontends(client):
    for origin in ("http://localhost:3000", "http://localhost:3001"):
        response = client.options(
            "/api/v1/zones",
            headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
        )
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == origin
