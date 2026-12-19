
from app.models.domain import Zone
from app.repositories.festival_repository import FestivalRepository


def make_zone(zone_id: str, code: str) -> Zone:
    return Zone(
        id=zone_id,
        code=code,
        name="Test Zone",
        short_name="Test",
        description="Repository test zone",
        capacity=500,
        occupancy=0,
        flow_rate_per_min=0,
        dwell_time_mins=0,
        total_footfall=0,
        sensor_id="TEST-SENSOR",
        map_x_pct=50,
        map_y_pct=50,
    )


def test_create_zone_if_absent_adds_new_zone():
    repository = FestivalRepository()
    zone = make_zone("zone-test-new", "TEST-NEW")

    result = repository.create_zone_if_absent(zone)

    assert result is True
    assert repository.get_zone(zone.id) is zone
    assert zone.id in repository.occupancy_history


def test_create_zone_if_absent_rejects_duplicate_id():
    repository = FestivalRepository()
    existing = repository.list_zones()[0]

    duplicate = make_zone(existing.id, "UNIQUE-CODE")

    assert repository.create_zone_if_absent(duplicate) is False


def test_create_zone_if_absent_rejects_duplicate_code():
    repository = FestivalRepository()
    existing = repository.list_zones()[0]

    duplicate = make_zone("zone-new-id", existing.code)

    assert repository.create_zone_if_absent(duplicate) is False
    assert repository.get_zone("zone-new-id") is None
