
from unittest.mock import MagicMock

import pytest
from botocore.exceptions import ClientError

from app.data.seed_data import seed_incidents
from app.repositories.dynamodb_repository import DynamoDBRepository


@pytest.fixture
def repository():
    table = MagicMock()
    return DynamoDBRepository(
        table=table,
        initialize=False,
    )


def test_create_incident(repository):
    incident = seed_incidents()[0]

    repository.create_incident(incident)

    repository.table.put_item.assert_called_once()

    saved_item = repository.table.put_item.call_args.kwargs["Item"]

    assert saved_item["id"] == incident.id
    assert saved_item["version"] == 1


def test_duplicate_incident_is_rejected(repository):
    incident = seed_incidents()[0]
    repository._put_if_absent = MagicMock(return_value=False)

    with pytest.raises(ValueError, match="already exists"):
        repository.create_incident(incident)


def test_get_incident_returns_incident(repository):
    incident = seed_incidents()[0]

    from app.repositories.dynamodb_serialization import incident_to_item

    repository.table.get_item.return_value = {
        "Item": incident_to_item(incident)
    }

    retrieved = repository.get_incident(incident.id)

    assert retrieved is not None
    assert retrieved.id == incident.id
    assert retrieved.priority == incident.priority


def test_save_incident_increments_version(repository):
    incident = seed_incidents()[0]

    repository.save_incident(incident)

    repository.table.put_item.assert_called_once()

    saved_item = repository.table.put_item.call_args.kwargs["Item"]

    assert saved_item["version"] == incident.version + 1


def test_stale_incident_update_is_rejected(repository):
    incident = seed_incidents()[0]

    error = ClientError(
        {
            "Error": {
                "Code": "ConditionalCheckFailedException",
                "Message": "Version mismatch",
            }
        },
        "PutItem",
    )

    repository.table.put_item.side_effect = error

    result = repository.save_incident(incident)

    assert result is False


def test_list_incidents(repository):
    incidents = seed_incidents()

    from app.repositories.dynamodb_serialization import incident_to_item

    repository.table.query.return_value = {
        "Items": [
            incident_to_item(incident)
            for incident in incidents
        ]
    }

    result = repository.list_incidents()

    assert len(result) == len(incidents)
    assert {item.id for item in result} == {
        item.id for item in incidents
    }


def test_next_incident_id(repository):
    repository.table.update_item.return_value = {
        "Attributes": {
            "incident_counter": 104
        }
    }

    result = repository.next_incident_id()

    assert result == "INC-104"
    repository.table.update_item.assert_called_once()
