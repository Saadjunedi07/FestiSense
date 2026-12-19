
from app.repositories.festival_repository import FestivalRepository


def test_stale_incident_update_is_rejected():
    repository = FestivalRepository()
    original = repository.list_incidents()[0]

    # Simulate two requests reading the same incident version.
    request_a = repository.get_incident(original.id)
    request_b = repository.get_incident(original.id)

    assert request_a is not None
    assert request_b is not None
    assert request_a.version == request_b.version

    request_a.priority = "Critical"
    request_b.priority = "Low"

    # First update succeeds.
    assert repository.save_incident(request_a) is True

    # Second update is stale and must fail.
    assert repository.save_incident(request_b) is False

    saved = repository.get_incident(original.id)

    assert saved is not None
    assert saved.priority == "Critical"
    assert saved.version == original.version + 1


def test_get_incident_returns_detached_copy():
    repository = FestivalRepository()
    original = repository.list_incidents()[0]

    retrieved = repository.get_incident(original.id)

    assert retrieved is not None

    retrieved.priority = "Critical"
    retrieved.timeline.append(
        {
            "at": retrieved.reported_at,
            "note": "Uncommitted test change.",
            "source": "test",
        }
    )

    saved = repository.get_incident(original.id)

    assert saved is not None
    assert saved.priority == original.priority
    assert saved.timeline == original.timeline


def test_successful_incident_save_increments_version():
    repository = FestivalRepository()
    incident = repository.list_incidents()[0]

    updated = repository.get_incident(incident.id)

    assert updated is not None
    initial_version = updated.version

    updated.resolution_notes = "Test resolution."

    assert repository.save_incident(updated) is True

    saved = repository.get_incident(incident.id)

    assert saved is not None
    assert saved.version == initial_version + 1
    assert saved.resolution_notes == "Test resolution."
