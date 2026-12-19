from dataclasses import dataclass, field
from datetime import datetime


@dataclass
class Zone:
    id: str
    code: str
    name: str
    short_name: str
    description: str
    capacity: int
    occupancy: int
    flow_rate_per_min: float
    dwell_time_mins: float
    total_footfall: int
    sensor_id: str
    map_x_pct: float
    map_y_pct: float
    accessibility_notes: str = ""
    diversion_active: bool = False
    version: int = 1


@dataclass(frozen=True)
class OccupancySample:
    occupancy: int
    observed_at: datetime
    source: str = "simulated-sensor"


@dataclass
class Incident:
    id: str
    type: str
    zone_id: str
    sector_detail: str
    priority: str
    status: str
    description: str
    assigned_staff: str
    reported_at: datetime
    timeline: list[dict] = field(default_factory=list)
    resolution_notes: str = ""
    version: int = 1


@dataclass(frozen=True)
class RouteEdge:
    from_id: str
    to_id: str
    distance_meters: int
    duration_minutes: float
    accessible: bool
    instruction: str
    exposure_zone_id: str | None = None
