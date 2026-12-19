from datetime import datetime

from pydantic import Field

from app.schemas.common import APIModel


class OccupancyCreate(APIModel):
    occupancy: int = Field(ge=0, le=1_500_000)
    observed_at: datetime | None = None
    source: str = Field(default="simulated-sensor", min_length=3, max_length=100)


class OccupancyRecord(APIModel):
    zone_id: str
    occupancy: int = Field(ge=0)
    capacity: int = Field(gt=0)
    density_pct: float = Field(ge=0)
    observed_at: datetime
    source: str
    simulated: bool = True
