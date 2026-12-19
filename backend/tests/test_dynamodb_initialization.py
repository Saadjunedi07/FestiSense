from unittest.mock import MagicMock

import pytest
from botocore.exceptions import ClientError

from app.repositories import dynamodb_repository as dynamodb_module
from app.repositories.dynamodb_repository import DynamoDBRepository


def make_repository():
    table = MagicMock()
    repository = DynamoDBRepository(table=table, initialize=False)
    repository.client = table.meta.client
    return repository, table


def transaction_error(reasons):
    return ClientError(
        {
            "Error": {
                "Code": "TransactionCanceledException",
                "Message": "Transaction cancelled",
            },
            "CancellationReasons": reasons,
        },
        "TransactWriteItems",
    )


def test_completed_initialization_skips_seeding():
    repository, table = make_repository()
    repository._get_item = MagicMock(return_value={"status": "COMPLETE"})
    repository._load_as_of = MagicMock()

    repository.initialize_seed_data()

    repository._load_as_of.assert_called_once()
    table.update_item.assert_not_called()
    table.put_item.assert_not_called()
    table.meta.client.transact_write_items.assert_not_called()


def test_active_initialization_lease_prevents_second_worker():
    repository, table = make_repository()
    repository._get_item = MagicMock(
        return_value={"status": "IN_PROGRESS", "lease_until": 9999999999}
    )
    repository._claim_seed_lease = MagicMock(
        side_effect=RuntimeError("DynamoDB seed initialization is already running")
    )

    with pytest.raises(RuntimeError, match="already running"):
        repository.initialize_seed_data()

    repository._claim_seed_lease.assert_called_once()
    table.put_item.assert_not_called()


def test_seed_lease_claim_uses_expiry_condition():
    repository, table = make_repository()

    repository._claim_seed_lease({"PK": "META", "SK": "SEED#v1"}, "worker-a")

    kwargs = table.update_item.call_args.kwargs
    assert "lease_until < :now" in kwargs["ConditionExpression"]
    assert kwargs["ExpressionAttributeValues"][":owner"] == "worker-a"
    assert kwargs["ExpressionAttributeValues"][":lease_until"] > kwargs["ExpressionAttributeValues"][":now"]


def test_expired_lease_can_be_taken_over_and_seed_completed(monkeypatch):
    repository, table = make_repository()
    repository._get_item = MagicMock(return_value={"status": "IN_PROGRESS", "lease_until": 1})
    monkeypatch.setattr(dynamodb_module, "seed_zones", lambda: [])
    monkeypatch.setattr(dynamodb_module, "seed_occupancy_history", lambda zones: {})
    monkeypatch.setattr(dynamodb_module, "seed_incidents", lambda: [])
    repository._load_as_of = MagicMock()

    repository.initialize_seed_data()

    # One update claims the expired lease; one renews before the counter Put;
    # the final update marks initialization complete.
    assert table.update_item.call_count == 3
    completion_call = table.update_item.call_args.kwargs
    assert "owner_id = :owner" in completion_call["ConditionExpression"]
    assert "COMPLETE" in completion_call["ExpressionAttributeValues"].values()
    repository._load_as_of.assert_called_once()
    table.meta.client.transact_write_items.assert_called_once()


def test_seed_put_checks_lease_and_puts_item_atomically():
    repository, table = make_repository()
    repository._renew_seed_lease = MagicMock()
    marker = {"PK": "META", "SK": "SEED#v1"}
    item = {"PK": "ZONE#z1", "SK": "PROFILE", "name": "Main"}

    repository._seed_put(marker, "worker-a", item)

    repository._renew_seed_lease.assert_called_once_with(marker, "worker-a")
    transaction = table.meta.client.transact_write_items.call_args.kwargs["TransactItems"]
    assert len(transaction) == 2
    assert "ConditionCheck" in transaction[0]
    assert transaction[0]["ConditionCheck"]["ConditionExpression"] == "owner_id = :owner"
    assert "Put" in transaction[1]
    assert transaction[1]["Put"]["ConditionExpression"].startswith("attribute_not_exists")


def test_stale_worker_seed_write_is_rejected():
    repository, table = make_repository()
    repository._renew_seed_lease = MagicMock()
    table.meta.client.transact_write_items.side_effect = transaction_error(
        [{"Code": "ConditionalCheckFailed"}, {"Code": "None"}]
    )

    with pytest.raises(RuntimeError, match="lease was lost"):
        repository._seed_put(
            {"PK": "META", "SK": "SEED#v1"},
            "stale-worker",
            {"PK": "ZONE#z1", "SK": "PROFILE"},
        )


def test_existing_seed_item_is_treated_as_idempotent():
    repository, table = make_repository()
    repository._renew_seed_lease = MagicMock()
    table.meta.client.transact_write_items.side_effect = transaction_error(
        [{"Code": "None"}, {"Code": "ConditionalCheckFailed"}]
    )

    repository._seed_put(
        {"PK": "META", "SK": "SEED#v1"},
        "worker-a",
        {"PK": "ZONE#z1", "SK": "PROFILE"},
    )


def test_transaction_cancellation_without_reasons_fails_closed():
    repository, table = make_repository()
    repository._renew_seed_lease = MagicMock()
    table.meta.client.transact_write_items.side_effect = transaction_error([])

    with pytest.raises(RuntimeError, match="transaction"):
        repository._seed_put(
            {"PK": "META", "SK": "SEED#v1"},
            "worker-a",
            {"PK": "ZONE#z1", "SK": "PROFILE"},
        )
