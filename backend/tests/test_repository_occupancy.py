
from datetime import datetime, timedelta, timezone

from app.models.domain import OccupancySample
from app.repositories.festival_repository import FestivalRepository


def test_record_occupancy_updates_zone_history_and_timestamp():
    repository = FestivalRepository()
    zone = repository.list_zones()[0]

    observed_at = max(
        repository.as_of,
        datetime.now(timezone.utc),
    ) + timedelta(seconds=1)

    sample = OccupancySample(
        occupancy=350,
        observed_at=observed_at,
        source="test-sensor",
    )

    updated_zone = repository.record_occupancy(zone.id, sample)

    assert updated_zone is not None
    assert updated_zone.occupancy == 350
    assert updated_zone.total_footfall >= 350

    history = repository.get_occupancy_history(zone.id)

    assert history[-1] == sample
    assert repository.as_of == observed_at


def test_record_occupancy_retains_only_latest_24_samples():
    repository = FestivalRepository()
    zone = repository.list_zones()[0]

    start = max(
        repository.as_of,
        datetime.now(timezone.utc),
    ) + timedelta(seconds=1)

    samples = []

    for index in range(30):
        sample = OccupancySample(
            occupancy=100 + index,
            observed_at=start + timedelta(seconds=index),
            source="test-sensor",
        )

        repository.record_occupancy(zone.id, sample)
        samples.append(sample)

    history = repository.get_occupancy_history(zone.id)

    assert len(history) == 24
    assert history == samples[-24:]
    assert history[-1].occupancy == 129
    assert repository.as_of == samples[-1].observed_at


def test_record_occupancy_returns_none_for_unknown_zone():
    repository = FestivalRepository()
    previous_as_of = repository.as_of

    sample = OccupancySample(
        occupancy=100,
        observed_at=datetime.now(timezone.utc),
        source="test-sensor",
    )

    result = repository.record_occupancy("unknown-zone", sample)

    assert result is None
    assert repository.as_of == previous_as_of
