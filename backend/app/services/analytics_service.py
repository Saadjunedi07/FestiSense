import pandas as pd

from app.repositories.festival_repository import FestivalRepository
from app.schemas.analytics import CrowdAnalytics, DashboardAnalytics, IncidentAnalytics
from app.services.zone_service import ZoneService


class AnalyticsService:
    def __init__(self, repository: FestivalRepository, zones: ZoneService) -> None:
        self.repository = repository
        self.zones = zones

    def _zone_frame(self) -> pd.DataFrame:
        return pd.DataFrame(
            [
                {
                    "id": zone.id,
                    "name": zone.name,
                    "occupancy": zone.occupancy,
                    "capacity": zone.capacity,
                    "footfall": zone.total_footfall,
                    "density": self.zones.density_pct(zone),
                    "status": self.zones.density_status(zone),
                }
                for zone in self.repository.zones.values()
            ]
        )

    def dashboard(self) -> DashboardAnalytics:
        with self.repository.lock:
            frame = self._zone_frame()
            return DashboardAnalytics(
                total_occupancy=int(frame["occupancy"].sum()),
                total_capacity=int(frame["capacity"].sum()),
                overall_density_pct=round(float(frame["occupancy"].sum() / frame["capacity"].sum() * 100), 2),
                total_footfall=int(frame["footfall"].sum()),
                active_incidents=sum(1 for item in self.repository.incidents.values() if item.status != "Resolved"),
                zone_status_counts={str(key): int(value) for key, value in frame["status"].value_counts().items()},
                as_of=self.repository.as_of,
            )

    def crowd(self) -> CrowdAnalytics:
        with self.repository.lock:
            frame = self._zone_frame()
            busiest = frame.loc[frame["density"].idxmax()]
            return CrowdAnalytics(
                density_distribution={str(key): int(value) for key, value in frame["status"].value_counts().items()},
                average_density_pct=round(float(frame["density"].mean()), 2),
                busiest_zone_id=str(busiest["id"]),
                busiest_zone_name=str(busiest["name"]),
                as_of=self.repository.as_of,
            )

    def incidents(self) -> IncidentAnalytics:
        with self.repository.lock:
            frame = pd.DataFrame(
                [{"priority": item.priority, "status": item.status} for item in self.repository.incidents.values()]
            )
            active = frame[frame["status"] != "Resolved"]
            return IncidentAnalytics(
                total_incidents=len(frame),
                active_by_priority={str(key): int(value) for key, value in active["priority"].value_counts().items()},
                status_counts={str(key): int(value) for key, value in frame["status"].value_counts().items()},
                as_of=self.repository.as_of,
            )
