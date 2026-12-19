from threading import RLock

from app.data.seed_data import (
    SIMULATION_AS_OF,
    seed_accessibility_features,
    seed_incidents,
    seed_occupancy_history,
    seed_places,
    seed_route_edges,
    seed_zones,
)
from app.models.domain import Incident, OccupancySample, RouteEdge, Zone


class FestivalRepository:
    """The single shared, thread-safe, simulated data store for both API audiences."""

    def __init__(self) -> None:
        zones = seed_zones()
        self.zones: dict[str, Zone] = {zone.id: zone for zone in zones}
        self.occupancy_history: dict[str, list[OccupancySample]] = seed_occupancy_history(zones)
        incidents = seed_incidents()
        self.incidents: dict[str, Incident] = {incident.id: incident for incident in incidents}
        self.places = seed_places()
        self.accessibility_features = seed_accessibility_features()
        self.route_edges: list[RouteEdge] = seed_route_edges()
        self.as_of = SIMULATION_AS_OF
        self._incident_counter = max(int(item.id.split("-")[1]) for item in incidents)
        self._lock = RLock()

    @property
    def lock(self) -> RLock:
        return self._lock

    def next_incident_id(self) -> str:
        with self._lock:
            self._incident_counter += 1
            return f"INC-{self._incident_counter}"
