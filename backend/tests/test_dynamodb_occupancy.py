
from datetime import datetime, timezone
from unittest.mock import MagicMock

import pytest

from app.data.seed_data import seed_zones
from app.models.domain import OccupancySample
from app.repositories.dynamodb_repository import DynamoDBRepository
from app.repositories.dynamodb_serialization import occupancy_to_item, zone_to_item


@pytest.fixture
def repository():
    table = MagicMock()
    repo = DynamoDBRepository(table=table, initialize=False)
    repo.client = table.meta.client

    zone = seed_zones()[0]

    repo.get_zone = MagicMock(return_value=zone)
    repo._get_item = MagicMock(return_value=None)

    return repo, zone


def make_sample(occupancy=350):
    return OccupancySample(
        occupancy=occupancy,
        observed_at=datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc),
        source="test-sensor",
    )


def test_record_occupancy_updates_zone_and_history(repository):
    repo, zone = repository
    sample = make_sample(350)

    updated = repo.record_occupancy(zone.id, sample)

    assert updated is not None
    assert updated.occupancy == 350
    assert updated.total_footfall >= 350
    assert updated.version == zone.version + 1

    repo.table.meta.client.transact_write_items.assert_called_once()

    transaction = (
        repo.table.meta.client.transact_write_items.call_args.kwargs[
            "TransactItems"
        ]
    )

    assert len(transaction) == 2
    assert "Update" in transaction[0]
    assert "Put" in transaction[1]


def test_record_occupancy_unknown_zone_returns_none(repository):
    repo, zone = repository
    repo.get_zone.return_value = None

    result = repo.record_occupancy(zone.id, make_sample())

    assert result is None
    repo.table.meta.client.transact_write_items.assert_not_called()


def test_record_occupancy_duplicate_sample_is_idempotent(repository):
    repo, zone = repository
    sample = make_sample(350)

    repo._get_item.return_value = occupancy_to_item(zone.id, sample)

    result = repo.record_occupancy(zone.id, sample)

    assert result == zone
    repo.table.meta.client.transact_write_items.assert_not_called()


def test_record_occupancy_conflicting_duplicate_raises_error(repository):
    repo, zone = repository
    sample = make_sample(350)

    existing = occupancy_to_item(zone.id, sample)
    existing["occupancy"] = 200

    repo._get_item.return_value = existing

    with pytest.raises(ValueError, match="already exists"):
        repo.record_occupancy(zone.id, sample)

    repo.table.meta.client.transact_write_items.assert_not_called()


def test_record_occupancy_uses_version_condition(repository):
    repo, zone = repository

    repo.record_occupancy(zone.id, make_sample())

    transaction = (
        repo.table.meta.client.transact_write_items.call_args.kwargs[
            "TransactItems"
        ]
    )

    update_operation = transaction[0]["Update"]

    assert update_operation["ConditionExpression"] == (
        "#version = :old_version"
    )
    assert update_operation["ExpressionAttributeNames"]["#version"] == "version"
