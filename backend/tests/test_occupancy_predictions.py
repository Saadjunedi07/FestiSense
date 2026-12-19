def test_occupancy_history_and_predictions_are_simulated_and_deterministic(client):
    zone_id = "zone-main-entrance"
    first = client.get(f"/api/v1/zones/{zone_id}/predictions?minutes=30")
    second = client.get(f"/api/v1/zones/{zone_id}/predictions?minutes=30")
    assert first.status_code == 200
    assert first.json() == second.json()
    assert first.json()["simulated"] is True
    assert first.json()["method"] == "deterministic-linear-trend-v1"

    recorded = client.post(
        f"/api/v1/zones/{zone_id}/occupancy",
        json={
            "occupancy": 4700,
            "observed_at": "2026-12-17T14:45:00Z",
            "source": "simulated-manual-check",
        },
    )
    assert recorded.status_code == 201
    assert recorded.json()["simulated"] is True
    history = client.get(f"/api/v1/zones/{zone_id}/occupancy/history")
    assert history.status_code == 200
    assert history.json()[-1]["occupancy"] == 4700
    assert client.get(f"/api/v1/zones/{zone_id}/predictions?minutes=20").status_code == 422
