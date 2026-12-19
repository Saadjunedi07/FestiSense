from datetime import datetime, timezone

from app.models.domain import OccupancySample
from app.repositories.festival_repository import FestivalRepository
from app.schemas.occupancy import OccupancyCreate, OccupancyRecord
from app.services.zone_service import ZoneService


class OccupancyService:
    def __init__(self, repository: FestivalRepository, zones: ZoneService) -> None:
        self.repository = repository
        self.zones = zones

    def record(self, zone_id: str, payload: OccupancyCreate) -> OccupancyRecord:
        zone = self.zones.get_zone(zone_id)
        observed_at = payload.observed_at or datetime.now(timezone.utc)
        with self.repository.lock:
            zone.occupancy = payload.occupancy
            zone.total_footfall = max(zone.total_footfall, payload.occupancy)
            history = self.repository.occupancy_history.setdefault(zone_id, [])
            history.append(OccupancySample(payload.occupancy, observed_at, payload.source))
            history.sort(key=lambda sample: sample.observed_at)
            del history[:-24]
            self.repository.as_of = max(self.repository.as_of, observed_at)
            return OccupancyRecord(
                zone_id=zone_id,
                occupancy=zone.occupancy,
                capacity=zone.capacity,
                density_pct=self.zones.density_pct(zone),
                observed_at=observed_at,
                source=payload.source,
            )

    def history(self, zone_id: str) -> list[OccupancyRecord]:
        zone = self.zones.get_zone(zone_id)
        with self.repository.lock:
            return [
                OccupancyRecord(
                    zone_id=zone_id,
                    occupancy=sample.occupancy,
                    capacity=zone.capacity,
                    density_pct=round(sample.occupancy / zone.capacity * 100, 2),
                    observed_at=sample.observed_at,
                    source=sample.source,
                )
                for sample in self.repository.occupancy_history.get(zone_id, [])
            ]
