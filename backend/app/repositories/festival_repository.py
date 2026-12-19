
from copy import deepcopy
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
from app.repositories.base import FestivalRepositoryProtocol


class FestivalRepository(FestivalRepositoryProtocol):
    """The single shared, thread-safe, simulated data store."""

    def __init__(self) -> None:
        zones = seed_zones()
        self.zones: dict[str, Zone] = {
            zone.id: zone for zone in zones
        }

        self.occupancy_history: dict[str, list[OccupancySample]] = (
            seed_occupancy_history(zones)
        )

        incidents = seed_incidents()
        self.incidents: dict[str, Incident] = {
            incident.id: incident for incident in incidents
        }

        self.places = seed_places()
        self.accessibility_features = seed_accessibility_features()
        self.route_edges: list[RouteEdge] = seed_route_edges()

        self.as_of = SIMULATION_AS_OF

        self._incident_counter = max(
            int(item.id.split("-")[1]) for item in incidents
        )

        self._lock = RLock()

    @property
    def lock(self) -> RLock:
        return self._lock

    # --------------------------------------------------
    # Zone operations
    # --------------------------------------------------

    def list_zones(self) -> list[Zone]:
        with self._lock:
            return deepcopy(list(self.zones.values()))

    def get_zone(self, zone_id: str) -> Zone | None:
        with self._lock:
            return self.zones.get(zone_id)

    def create_zone_if_absent(self, zone: Zone) -> bool:
        """Atomically create a zone if its ID and code are unique."""

        with self._lock:
            normalized_code = zone.code.strip().upper()

            duplicate = any(
                existing.id == zone.id
                or existing.code.strip().upper() == normalized_code
                for existing in self.zones.values()
            )

            if duplicate:
                return False

            zone.version = 1
            self.zones[zone.id] = zone
            self.occupancy_history.setdefault(zone.id, [])

            return True

    def save_zone(self, zone: Zone) -> None:
        """Save a zone only if its version has not changed."""

        with self._lock:
            current = self.zones.get(zone.id)

            if current is None:
                raise ValueError(f"Zone not found: {zone.id}")

            if current.version != zone.version:
                raise ValueError(
                    f"Zone {zone.id} was modified by another operation."
                )

            updated_zone = deepcopy(zone)
            updated_zone.version += 1

            self.zones[zone.id] = updated_zone

    # --------------------------------------------------
    # Incident operations
    # --------------------------------------------------

    def list_incidents(self) -> list[Incident]:
        with self._lock:
            return deepcopy(list(self.incidents.values()))

    def get_incident(self, incident_id: str) -> Incident | None:
        with self._lock:
            incident = self.incidents.get(incident_id)

            return (
                deepcopy(incident)
                if incident is not None
                else None
            )

    def create_incident(self, incident: Incident) -> None:
        with self._lock:
            if incident.id in self.incidents:
                raise ValueError(
                    f"Incident already exists: {incident.id}"
                )

            self.incidents[incident.id] = deepcopy(incident)

    def save_incident(self, incident: Incident) -> bool:
        """Save only if the incident has not changed since it was read."""

        with self._lock:
            current = self.incidents.get(incident.id)

            if current is None or current.version != incident.version:
                return False

            updated_incident = deepcopy(incident)
            updated_incident.version += 1

            self.incidents[incident.id] = updated_incident

            return True

    def next_incident_id(self) -> str:
        with self._lock:
            self._incident_counter += 1
            return f"INC-{self._incident_counter}"

    # --------------------------------------------------
    # Occupancy operations
    # --------------------------------------------------

    def get_occupancy_history(
        self,
        zone_id: str,
    ) -> list[OccupancySample]:
        with self._lock:
            return list(self.occupancy_history.get(zone_id, []))

    def record_occupancy(
        self,
        zone_id: str,
        sample: OccupancySample,
    ) -> Zone | None:
        """Update zone occupancy and history as one locked operation."""

        with self._lock:
            zone = self.zones.get(zone_id)

            if zone is None:
                return None

            zone.occupancy = sample.occupancy

            zone.total_footfall = max(
                zone.total_footfall,
                sample.occupancy,
            )

            zone.version += 1

            history = self.occupancy_history.setdefault(
                zone_id,
                [],
            )

            history.append(sample)
            history.sort(key=lambda item: item.observed_at)

            self.occupancy_history[zone_id] = history[-24:]

            self.as_of = max(
                self.as_of,
                sample.observed_at,
            )

            return deepcopy(zone)
