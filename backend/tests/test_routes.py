def test_accessible_route_excludes_inaccessible_edges(client):
    response = client.post(
        "/api/v1/routes/recommendations",
        json={
            "origin_id": "zone-main-entrance",
            "destination_id": "first-aid",
            "preference": "accessibility",
            "accessibility_required": True,
            "max_alternatives": 2,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["simulated"] is True
    assert body["routes"]
    for route in body["routes"]:
        assert route["accessibility_compliant"] is True
        assert all(step["accessible"] for step in route["steps"])


def test_route_rejects_unknown_location(client):
    response = client.post(
        "/api/v1/routes/recommendations",
        json={"origin_id": "unknown", "destination_id": "first-aid"},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "route_unavailable"


def test_gate_origins_and_visitor_navigation_features(client):
    for gate_id in ("gate-a", "gate-b", "gate-c"):
        response = client.post(
            "/api/v1/visitor/navigation",
            json={
                "origin_id": gate_id,
                "destination_id": "main-stage",
                "preference": "optimal",
                "accessibility_mode": False,
                "max_alternatives": 3,
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert body["origin_id"] == gate_id
        assert body["simulated"] is True
        assert 1 <= len(body["routes"]) <= 3

    mapped = client.post(
        "/api/v1/visitor/navigation",
        json={
            "origin_id": "gate-a",
            "destination_id": "zone-family",
            "preference": "accessible",
            "accessibility_mode": False,
            "max_alternatives": 3,
        },
    )
    assert mapped.status_code == 200
    for route in mapped.json()["routes"]:
        assert route["preference"] == "accessibility"
        assert route["accessibility_compliant"] is True
        assert all(step["accessible"] for step in route["steps"])

    inaccessible_direct_filtered = client.post(
        "/api/v1/visitor/navigation",
        json={
            "origin_id": "zone-food-court",
            "destination_id": "zone-family",
            "preference": "fastest",
            "accessibility_mode": True,
            "max_alternatives": 3,
        },
    )
    assert inaccessible_direct_filtered.status_code == 200
    for route in inaccessible_direct_filtered.json()["routes"]:
        assert route["accessibility_compliant"] is True
        assert all(step["accessible"] for step in route["steps"])
        assert route["waypoints"] != ["zone-food-court", "zone-family"]

    invalid_max = client.post(
        "/api/v1/visitor/navigation",
        json={
            "origin_id": "gate-a",
            "destination_id": "main-stage",
            "max_alternatives": 4,
        },
    )
    assert invalid_max.status_code == 422
