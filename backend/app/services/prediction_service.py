import numpy as np

from app.repositories.festival_repository import FestivalRepository
from app.schemas.predictions import PredictionResponse, ZonePredictionSummary
from app.services.zone_service import ZoneService


class PredictionService:
    """Deterministic linear prediction over simulated history; no random inputs."""

    METHOD = "deterministic-linear-trend-v1"

    def __init__(self, repository: FestivalRepository, zones: ZoneService) -> None:
        self.repository = repository
        self.zones = zones

    def predict(self, zone_id: str, horizon_minutes: int) -> PredictionResponse:
        if horizon_minutes not in (15, 30):
            raise ValueError("Prediction horizon must be either 15 or 30 minutes.")
        zone = self.zones.get_zone(zone_id)
        with self.repository.lock:
            history = self.repository.occupancy_history.get(zone_id, [])
            if not history:
                history = []
            if len(history) >= 2:
                newest = history[-1].observed_at
                elapsed_minutes = np.array(
                    [(sample.observed_at - newest).total_seconds() / 60 for sample in history], dtype=float
                )
                values = np.array([sample.occupancy for sample in history], dtype=float)
                slope, intercept = np.polyfit(elapsed_minutes, values, 1)
                baseline = slope * horizon_minutes + intercept
                trend = float(slope)
            else:
                baseline = float(zone.occupancy)
                trend = 0.0
            # Stable domain adjustment: 5% of current flow is expected to remain in-zone.
            predicted = max(0, int(round(baseline + zone.flow_rate_per_min * horizon_minutes * 0.05)))
            current_density = self.zones.density_pct(zone)
            predicted_density = round(predicted / zone.capacity * 100, 2)
            if predicted_density >= 90:
                status = "Overload"
            elif predicted_density >= 75:
                status = "Warning"
            elif predicted_density >= 60:
                status = "Moderate"
            else:
                status = "Optimal"
            return PredictionResponse(
                zone_id=zone_id,
                horizon_minutes=horizon_minutes,
                current_occupancy=zone.occupancy,
                predicted_occupancy=predicted,
                capacity=zone.capacity,
                current_density_pct=current_density,
                predicted_density_pct=predicted_density,
                trend_per_minute=round(trend, 4),
                density_status=status,
                confidence=0.82 if len(history) >= 4 else 0.55,
                method=self.METHOD,
                as_of=history[-1].observed_at if history else self.repository.as_of,
            )

    def all_predictions(self) -> list[ZonePredictionSummary]:
        with self.repository.lock:
            zone_ids = list(self.repository.zones)
        return [
            ZonePredictionSummary(
                zone_id=zone_id,
                zone_name=self.zones.get_zone(zone_id).name,
                prediction_15m=self.predict(zone_id, 15),
                prediction_30m=self.predict(zone_id, 30),
            )
            for zone_id in zone_ids
        ]
