from fastapi import Request

from app.repositories.festival_repository import FestivalRepository
from app.services.analytics_service import AnalyticsService
from app.services.incident_service import IncidentService
from app.services.occupancy_service import OccupancyService
from app.services.prediction_service import PredictionService
from app.services.routing_service import RoutingService
from app.services.zone_service import ZoneService


class Services:
    """Application service container backed by one shared repository instance."""

    def __init__(self) -> None:
        self.repository = FestivalRepository()
        self.zones = ZoneService(self.repository)
        self.occupancy = OccupancyService(self.repository, self.zones)
        self.predictions = PredictionService(self.repository, self.zones)
        self.routes = RoutingService(self.repository, self.zones)
        self.incidents = IncidentService(self.repository, self.zones)
        self.analytics = AnalyticsService(self.repository, self.zones)


def get_services(request: Request) -> Services:
    return request.app.state.services
