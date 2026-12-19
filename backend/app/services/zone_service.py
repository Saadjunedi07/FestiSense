
from datetime import datetime
import re

from app.core.errors import ConflictError, NotFoundError
from app.models.domain import Zone
from app.repositories.base import FestivalRepositoryProtocol
from app.schemas.zones import MapPosition, ZoneCreate, ZoneResponse, ZoneUpdate


class ZoneService:
    def __init__(self, repository: FestivalRepositoryProtocol) -> None:
        self.repository = repository

    @staticmethod
    def density_pct(zone: Zone) -> float:
        return round((zone.occupancy / zone.capacity) * 100, 2)

    def density_status(self, zone: Zone) -> str:
        density = self.density_pct(zone)
        if density >= 90:
            return "Overload"
        if density >= 75:
            return "Warning"
        if density >= 60:
            return "Moderate"
        return "Optimal"

    def to_response(self, zone: Zone, as_of: datetime | None = None) -> ZoneResponse:
        return ZoneResponse(
            id=zone.id,
            code=zone.code,
            name=zone.name,
            short_name=zone.short_name,
            description=zone.description,
            capacity=zone.capacity,
            occupancy=zone.occupancy,
            flow_rate_per_min=zone.flow_rate_per_min,
            dwell_time_mins=zone.dwell_time_mins,
            total_footfall=zone.total_footfall,
            sensor_id=zone.sensor_id,
            map_position=MapPosition(x_pct=zone.map_x_pct, y_pct=zone.map_y_pct),
            accessibility_notes=zone.accessibility_notes,
            density_pct=self.density_pct(zone),
            density_status=self.density_status(zone),
            diversion_active=zone.diversion_active,
            as_of=as_of or self.repository.as_of,
        )

    def list_zones(self, status: str | None = None) -> list[ZoneResponse]:
        zones = self.repository.list_zones()

        if status:
            zones = [
                zone for zone in zones
                if self.density_status(zone).lower() == status.lower()
            ]

        return [self.to_response(zone) for zone in zones]

    def get_zone(self, zone_id: str) -> Zone:
        zone = self.repository.get_zone(zone_id)
        if zone is None:
            raise NotFoundError("Zone", zone_id)
        return zone

    def get_response(self, zone_id: str) -> ZoneResponse:
        return self.to_response(self.get_zone(zone_id))

    def create_zone(self, payload: ZoneCreate) -> ZoneResponse:
        normalized_id = "zone-" + re.sub(
            r"[^a-z0-9]+", "-", payload.code.lower()
        ).strip("-")
        

        zone = Zone(
            id=normalized_id,
            code=payload.code,
            name=payload.name,
            short_name=payload.short_name,
            description=payload.description,
            capacity=payload.capacity,
            occupancy=payload.occupancy,
            flow_rate_per_min=payload.flow_rate_per_min,
            dwell_time_mins=payload.dwell_time_mins,
            total_footfall=payload.total_footfall,
            sensor_id=payload.sensor_id,
            map_x_pct=payload.map_position.x_pct,
            map_y_pct=payload.map_position.y_pct,
            accessibility_notes=payload.accessibility_notes,
        )

        created = self.repository.create_zone_if_absent(zone)

        if not created:
            raise ConflictError(
                f"A zone with code '{payload.code}' already exists."
            )

        return self.to_response(zone)

    def update_zone(self, zone_id: str, payload: ZoneUpdate) -> ZoneResponse:
        zone = self.get_zone(zone_id)

        values = payload.model_dump(exclude_unset=True)
        map_position = values.pop("map_position", None)

        for field, value in values.items():
            setattr(zone, field, value)

        if map_position:
            zone.map_x_pct = map_position["x_pct"]
            zone.map_y_pct = map_position["y_pct"]

        self.repository.save_zone(zone)
        return self.to_response(zone)
