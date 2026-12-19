from datetime import datetime
from typing import Literal

from pydantic import Field

from app.schemas.common import APIModel


class PredictionResponse(APIModel):
    zone_id: str
    horizon_minutes: Literal[15, 30]
    current_occupancy: int = Field(ge=0)
    predicted_occupancy: int = Field(ge=0)
    capacity: int = Field(gt=0)
    current_density_pct: float = Field(ge=0)
    predicted_density_pct: float = Field(ge=0)
    trend_per_minute: float
    density_status: str
    confidence: float = Field(ge=0, le=1)
    method: str = "deterministic-linear-trend-v1"
    simulated: bool = True
    as_of: datetime


class ZonePredictionSummary(APIModel):
    zone_id: str
    zone_name: str
    prediction_15m: PredictionResponse
    prediction_30m: PredictionResponse
