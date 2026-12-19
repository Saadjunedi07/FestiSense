
from types import SimpleNamespace

import pytest

import app.dependencies as dependencies
from app.core.config import Settings
from app.repositories.dynamodb_repository import DynamoDBRepository
from app.repositories.festival_repository import FestivalRepository


def test_default_repository_backend_is_memory():
    settings = Settings()
    assert settings.repository_backend == "memory"


def test_create_repository_returns_memory_repository(monkeypatch):
    monkeypatch.setattr(
        dependencies,
        "get_settings",
        lambda: SimpleNamespace(repository_backend="memory"),
    )

    repository = dependencies.create_repository()

    assert isinstance(repository, FestivalRepository)


def test_dynamodb_selection_creates_dynamodb_repository(monkeypatch):
    settings = SimpleNamespace(
        repository_backend="dynamodb",
        dynamodb_table_name="FestiSenseData",
        aws_region="ap-southeast-2",
    )

    monkeypatch.setattr(
        dependencies,
        "get_settings",
        lambda: settings,
    )

    expected_repository = object()

    def fake_dynamodb_repository(**kwargs):
        assert kwargs["table_name"] == "FestiSenseData"
        assert kwargs["region_name"] == "ap-southeast-2"
        return expected_repository

    monkeypatch.setattr(
        dependencies,
        "DynamoDBRepository",
        fake_dynamodb_repository,
    )

    repository = dependencies.create_repository()

    assert repository is expected_repository


def test_services_accepts_injected_repository():
    repository = FestivalRepository()

    services = dependencies.Services(repository=repository)

    assert services.repository is repository
    assert services.zones.repository is repository
    assert services.incidents.repository is repository
