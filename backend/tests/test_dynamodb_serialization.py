
from datetime import datetime, timezone
from decimal import Decimal

from app.data.seed_data import seed_incidents, seed_zones
from app.models.domain import OccupancySample
from app.repositories.dynamodb_serialization import (
    incident_from_item,
    incident_to_item,
    occupancy_from_item,
    occupancy_to_item,
    zone_from_item,
    zone_to_item,
)



def test_zone_serialization_round_trip():
    original = seed_zones()[0]

    # Use a float to verify DynamoDB Decimal conversion.
    original.flow_rate_per_min = 64.5

    item = zone_to_item(original)

    assert item["PK"] == f"ZONE#{original.id}"
    assert item["SK"] == "PROFILE"
    assert isinstance(item["flow_rate_per_min"], Decimal)

    restored = zone_from_item(item)

    assert restored == original
    assert isinstance(restored.flow_rate_per_min, float)



def test_occupancy_serialization_round_trip():
    original = OccupancySample(
        occupancy=2450,
        observed_at=datetime(
            2026, 12, 19, 10, 30, tzinfo=timezone.utc
        ),
        source="test-sensor",
    )

    item = occupancy_to_item("zone-main-entrance", original)

    assert item["PK"] == "ZONE#zone-main-entrance"
    assert item["occupancy"] == 2450

    restored = occupancy_from_item(item)

    assert restored == original


def test_incident_serialization_round_trip():
    original = seed_incidents()[0]
    original.version = 3
    original.timeline.append(
        {
            "action": "Test update",
            "timestamp": "2026-12-19T10:30:00+00:00",
        }
    )

    item = incident_to_item(original)

    assert item["PK"] == f"INCIDENT#{original.id}"
    assert item["SK"] == "PROFILE"
    assert item["version"] == 3

    restored = incident_from_item(item)

    assert restored == original


def test_serialization_preserves_incident_timeline():
    original = seed_incidents()[0]

    original.timeline = [
        {
            "action": "Incident reported",
            "timestamp": "2026-12-19T10:00:00+00:00",
        },
        {
            "action": "Staff dispatched",
            "timestamp": "2026-12-19T10:05:00+00:00",
        },
    ]

    restored = incident_from_item(incident_to_item(original))

    assert restored.timeline == original.timeline
