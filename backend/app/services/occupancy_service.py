
from datetime import datetime, timezone

from app.models.domain import OccupancySample
from app.repositories.base import FestivalRepositoryProtocol
from app.schemas.occupancy import OccupancyCreate, OccupancyRecord
from app.services.zone_service import ZoneService


class OccupancyService:
    def __init__(
        self,
        repository: FestivalRepositoryProtocol,
        zones: ZoneService,
    ) -> None:
        self.repository = repository
        self.zones = zones

    def record(self, zone_id: str, payload: OccupancyCreate) -> OccupancyRecord:
        observed_at = payload.observed_at or datetime.now(timezone.utc)

        sample = OccupancySample(
            occupancy=payload.occupancy,
            observed_at=observed_at,
            source=payload.source,
        )

        zone = self.repository.record_occupancy(zone_id, sample)

        if zone is None:
            self.zones.get_zone(zone_id)

            raise RuntimeError(
                "Repository returned no zone after zone lookup."
            )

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
        history = self.repository.get_occupancy_history(zone_id)

        return [
            OccupancyRecord(
                zone_id=zone_id,
                occupancy=sample.occupancy,
                capacity=zone.capacity,
                density_pct=round(
                    sample.occupancy / zone.capacity * 100, 2
                ),
                observed_at=sample.observed_at,
                source=sample.source,
            )
            for sample in history
        ]
