
from dataclasses import asdict
from datetime import datetime
from decimal import Decimal
from typing import Any

from app.models.domain import Incident, OccupancySample, Zone


def _encode(value: Any) -> Any:
    """Convert Python values into DynamoDB-compatible values."""

    if isinstance(value, datetime):
        return {"__datetime__": value.isoformat()}

    if isinstance(value, float):
        return Decimal(str(value))

    if isinstance(value, dict):
        return {key: _encode(item) for key, item in value.items()}

    if isinstance(value, (list, tuple)):
        return [_encode(item) for item in value]

    return value


def _decode(value: Any) -> Any:
    """Restore Python values from DynamoDB-compatible values."""

    if isinstance(value, Decimal):
        return float(value)

    if isinstance(value, dict):
        if set(value.keys()) == {"__datetime__"}:
            return datetime.fromisoformat(value["__datetime__"])

        return {key: _decode(item) for key, item in value.items()}

    if isinstance(value, list):
        return [_decode(item) for item in value]

    return value


# --------------------------------------------------
# Zone serialization
# --------------------------------------------------

def zone_to_item(zone: Zone) -> dict:
    item = _encode(asdict(zone))

    item["PK"] = f"ZONE#{zone.id}"
    item["SK"] = "PROFILE"
    item["GSI1PK"] = "ENTITY#ZONE"
    item["GSI1SK"] = zone.id

    return item


def zone_from_item(item: dict) -> Zone:
    fields = {
        key: _decode(value)
        for key, value in item.items()
        if key in Zone.__dataclass_fields__
    }

    return Zone(**fields)


# --------------------------------------------------
# Occupancy serialization
# --------------------------------------------------

def occupancy_to_item(
    zone_id: str,
    sample: OccupancySample,
) -> dict:
    timestamp = sample.observed_at.isoformat()

    return {
        "PK": f"ZONE#{zone_id}",
        "SK": f"OCCUPANCY#{timestamp}",
        "occupancy": sample.occupancy,
        "observed_at": timestamp,
        "source": sample.source,
    }


def occupancy_from_item(item: dict) -> OccupancySample:
    return OccupancySample(
        occupancy=int(item["occupancy"]),
        observed_at=datetime.fromisoformat(item["observed_at"]),
        source=item.get("source", "simulated-sensor"),
    )


# --------------------------------------------------
# Incident serialization
# --------------------------------------------------

def incident_to_item(incident: Incident) -> dict:
    item = _encode(asdict(incident))

    item["PK"] = f"INCIDENT#{incident.id}"
    item["SK"] = "PROFILE"
    item["GSI1PK"] = "ENTITY#INCIDENT"
    item["GSI1SK"] = (
        f"{incident.reported_at.isoformat()}#{incident.id}"
    )

    return item


def incident_from_item(item: dict) -> Incident:
    fields = {
        key: _decode(value)
        for key, value in item.items()
        if key in Incident.__dataclass_fields__
    }

    return Incident(**fields)
