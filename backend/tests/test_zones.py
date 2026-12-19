def test_list_create_update_and_validate_zones(client):
    response = client.get("/api/v1/zones")
    assert response.status_code == 200
    zones = response.json()
    assert len(zones) >= 6
    assert zones[0]["simulated"] is True
    assert "density_pct" in zones[0]

    created = client.post(
        "/api/v1/zones",
        json={
            "code": "TE-01",
            "name": "Test Entry",
            "short_name": "Test Entry",
            "description": "Simulated test entry zone.",
            "capacity": 500,
            "occupancy": 100,
            "flow_rate_per_min": 4,
            "dwell_time_mins": 12,
            "total_footfall": 120,
            "sensor_id": "SIM-TE-01",
            "map_position": {"x_pct": 10, "y_pct": 15},
            "accessibility_notes": "Step-free simulated entry.",
        },
    )
    assert created.status_code == 201
    zone_id = created.json()["id"]
    assert zone_id == "zone-te-01"

    updated = client.patch(f"/api/v1/zones/{zone_id}", json={"capacity": 600})
    assert updated.status_code == 200
    assert updated.json()["capacity"] == 600

    invalid = client.post("/api/v1/zones", json={"code": "bad"})
    assert invalid.status_code == 422
    assert client.get("/api/v1/zones/unknown-zone").status_code == 404


def test_zone_diversion_persists_activation_and_deactivation(client):
    zone_id = "zone-food-court"
    initial = client.get(f"/api/v1/zones/{zone_id}")
    assert initial.status_code == 200
    assert initial.json()["diversion_active"] is False

    activated = client.patch(f"/api/v1/zones/{zone_id}", json={"diversion_active": True})
    assert activated.status_code == 200
    assert activated.json()["diversion_active"] is True

    fetched = client.get(f"/api/v1/zones/{zone_id}")
    assert fetched.status_code == 200
    assert fetched.json()["diversion_active"] is True

    deactivated = client.patch(f"/api/v1/zones/{zone_id}", json={"diversion_active": False})
    assert deactivated.status_code == 200
    assert deactivated.json()["diversion_active"] is False
    assert client.get(f"/api/v1/zones/{zone_id}").json()["diversion_active"] is False
