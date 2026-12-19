def test_incident_lifecycle_and_analytics(client):
    created = client.post(
        "/api/v1/incidents",
        json={
            "type": "Simulated queue concern",
            "zone_id": "zone-main-entrance",
            "sector_detail": "Gate A",
            "priority": "Medium",
            "description": "Simulated queue observation requiring review.",
            "assigned_staff": "Team Delta",
        },
    )
    assert created.status_code == 201
    incident_id = created.json()["id"]
    triaged = client.patch(f"/api/v1/incidents/{incident_id}", json={"status": "In Progress"})
    assert triaged.status_code == 200
    updated = client.patch(
        f"/api/v1/incidents/{incident_id}",
        json={"status": "Dispatched", "priority": "Critical"},
    )
    assert updated.status_code == 200
    assert updated.json()["priority"] == "Critical"
    note = client.post(f"/api/v1/incidents/{incident_id}/timeline", json={"note": "Team acknowledged."})
    assert note.status_code == 200
    assert len(note.json()["timeline"]) >= 3

    resolved = client.patch(
        f"/api/v1/incidents/{incident_id}",
        json={"status": "Resolved", "resolution_notes": "Queue cleared."},
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "Resolved"
    assert resolved.json()["resolution_notes"] == "Queue cleared."

    reopen_conflict = client.patch(f"/api/v1/incidents/{incident_id}", json={"status": "Active"})
    assert reopen_conflict.status_code == 409

    assert client.get("/api/v1/analytics/dashboard").status_code == 200
    assert client.get("/api/v1/analytics/crowd").status_code == 200
    assert client.get("/api/v1/analytics/incidents").status_code == 200


def test_visitor_safe_endpoints_share_festival_data(client):
    summary = client.get("/api/v1/visitor/summary")
    assert summary.status_code == 200
    summary_body = summary.json()
    assert summary_body["simulated"] is True
    assert summary_body["simulation_label"] == "simulated festival data"
    assert summary_body["active_visitors"] > 0
    assert summary_body["average_wait_minutes"] > 0
    assert summary_body["crowd_status"] in {"Optimal", "Moderate", "Warning", "Overload"}

    places = client.get("/api/v1/visitor/places")
    assert places.status_code == 200
    assert all(place["simulated"] for place in places.json())

    accessibility = client.get("/api/v1/visitor/accessibility")
    assert accessibility.status_code == 200
    feature_ids = {item["id"] for item in accessibility.json()}
    assert {"gate-a", "gate-b", "gate-c"}.issubset(feature_ids)

    navigation = client.post(
        "/api/v1/visitor/navigation",
        json={
            "origin_id": "zone-main-entrance",
            "destination_id": "north-garden-retreat",
            "preference": "optimal",
            "accessibility_mode": True,
        },
    )
    assert navigation.status_code == 200
    assert navigation.json()["routes"][0]["accessibility_compliant"] is True
