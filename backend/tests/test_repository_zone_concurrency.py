
from copy import deepcopy
from datetime import datetime, timezone

import pytest

from app.models.domain import OccupancySample
from app.repositories.festival_repository import FestivalRepository


def test_save_zone_increments_version():
    repository = FestivalRepository()

    zone = repository.get_zone("zone-main-entrance")
    assert zone is not None

    original_version = zone.version
    zone.capacity += 100

    repository.save_zone(zone)

    saved = repository.get_zone(zone.id)

    assert saved is not None
    assert saved.capacity == zone.capacity
    assert saved.version == original_version + 1


def test_save_zone_rejects_stale_version():
    repository = FestivalRepository()

    first_copy = deepcopy(
        repository.get_zone("zone-main-entrance")
    )
    stale_copy = deepcopy(first_copy)

    assert first_copy is not None
    assert stale_copy is not None

    first_copy.capacity += 100
    repository.save_zone(first_copy)

    stale_copy.capacity += 200

    with pytest.raises(ValueError, match="modified"):
        repository.save_zone(stale_copy)


def test_occupancy_update_increments_zone_version():
    repository = FestivalRepository()

    zone = repository.get_zone("zone-main-entrance")
    assert zone is not None

    original_version = zone.version

    sample = OccupancySample(
        occupancy=4600,
        observed_at=datetime(
            2026, 12, 19, 12, 0,
            tzinfo=timezone.utc,
        ),
        source="test-sensor",
    )

    updated = repository.record_occupancy(zone.id, sample)

    assert updated is not None
    assert updated.occupancy == 4600
    assert updated.version == original_version + 1

    stored = repository.get_zone(zone.id)
    assert stored is not None
    assert stored.version == original_version + 1
