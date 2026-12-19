
from datetime import datetime
from typing import Protocol, runtime_checkable

from app.models.domain import Incident, OccupancySample, RouteEdge, Zone


@runtime_checkable
class FestivalRepositoryProtocol(Protocol):
    """Storage contract shared by in-memory and persistent repositories."""

    as_of: datetime
    places: list[dict]
    accessibility_features: list[dict]
    route_edges: list[RouteEdge]

    # Zone operations

    def list_zones(self) -> list[Zone]:
        ...

    def get_zone(self, zone_id: str) -> Zone | None:
        ...

    def create_zone_if_absent(self, zone: Zone) -> bool:
        ...

    def save_zone(self, zone: Zone) -> None:
        ...

    # Incident operations

    def list_incidents(self) -> list[Incident]:
        ...

    def get_incident(self, incident_id: str) -> Incident | None:
        ...

    def create_incident(self, incident: Incident) -> None:
        ...

    def save_incident(self, incident: Incident) -> bool:
        ...

    def next_incident_id(self) -> str:
        ...

    # Occupancy operations

    def get_occupancy_history(
        self, zone_id: str
    ) -> list[OccupancySample]:
        ...

    def record_occupancy(
        self, zone_id: str, sample: OccupancySample
    ) -> Zone | None:
        ...
