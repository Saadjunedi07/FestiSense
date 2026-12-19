from app.repositories.dynamodb_repository import DynamoDBRepository
from fastapi import Request

from app.core.config import get_settings
from app.repositories.base import FestivalRepositoryProtocol
from app.repositories.dynamodb_repository import DynamoDBRepository
from app.repositories.festival_repository import FestivalRepository
from app.services.analytics_service import AnalyticsService
from app.services.incident_service import IncidentService
from app.services.occupancy_service import OccupancyService
from app.services.prediction_service import PredictionService
from app.services.routing_service import RoutingService
from app.services.zone_service import ZoneService


def create_repository() -> FestivalRepositoryProtocol:
    """Create the configured repository implementation."""

    settings = get_settings()

    if settings.repository_backend == "memory":
        return FestivalRepository()

    if settings.repository_backend == "dynamodb":
        return DynamoDBRepository(
            table_name=settings.dynamodb_table_name,
            region_name=settings.aws_region,
        )

    raise ValueError(
        f"Unsupported repository backend: {settings.repository_backend}"
    )


class Services:
    """Application service container backed by one shared repository."""

    def __init__(
        self,
        repository: FestivalRepositoryProtocol | None = None,
    ) -> None:
        self.repository = repository or create_repository()

        self.zones = ZoneService(self.repository)
        self.occupancy = OccupancyService(self.repository, self.zones)
        self.predictions = PredictionService(self.repository, self.zones)
        self.routes = RoutingService(self.repository, self.zones)
        self.incidents = IncidentService(self.repository, self.zones)
        self.analytics = AnalyticsService(self.repository, self.zones)


def get_services(request: Request) -> Services:
    return request.app.state.services
