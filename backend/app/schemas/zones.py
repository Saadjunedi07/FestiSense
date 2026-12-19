from datetime import datetime

from pydantic import Field, field_validator

from app.schemas.common import APIModel


class MapPosition(APIModel):
    x_pct: float = Field(ge=0, le=100)
    y_pct: float = Field(ge=0, le=100)


class ZoneCreate(APIModel):
    code: str = Field(min_length=2, max_length=20, pattern=r"^[A-Za-z0-9-]+$")
    name: str = Field(min_length=2, max_length=100)
    short_name: str = Field(min_length=2, max_length=50)
    description: str = Field(min_length=2, max_length=500)
    capacity: int = Field(gt=0, le=1_000_000)
    occupancy: int = Field(default=0, ge=0, le=1_500_000)
    flow_rate_per_min: float = Field(default=0, ge=-10_000, le=10_000)
    dwell_time_mins: float = Field(default=0, ge=0, le=1_440)
    total_footfall: int = Field(default=0, ge=0)
    sensor_id: str = Field(min_length=2, max_length=100)
    map_position: MapPosition
    accessibility_notes: str = Field(default="", max_length=500)

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.upper()


class ZoneUpdate(APIModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    short_name: str | None = Field(default=None, min_length=2, max_length=50)
    description: str | None = Field(default=None, min_length=2, max_length=500)
    capacity: int | None = Field(default=None, gt=0, le=1_000_000)
    flow_rate_per_min: float | None = Field(default=None, ge=-10_000, le=10_000)
    dwell_time_mins: float | None = Field(default=None, ge=0, le=1_440)
    sensor_id: str | None = Field(default=None, min_length=2, max_length=100)
    map_position: MapPosition | None = None
    accessibility_notes: str | None = Field(default=None, max_length=500)
    diversion_active: bool | None = None


class ZoneResponse(ZoneCreate):
    id: str
    density_pct: float = Field(ge=0)
    density_status: str
    diversion_active: bool = False
    simulated: bool = True
    as_of: datetime
