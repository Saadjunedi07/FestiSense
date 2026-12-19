from datetime import datetime

from pydantic import Field

from app.schemas.common import APIModel


class DashboardAnalytics(APIModel):
    total_occupancy: int = Field(ge=0)
    total_capacity: int = Field(gt=0)
    overall_density_pct: float = Field(ge=0)
    total_footfall: int = Field(ge=0)
    active_incidents: int = Field(ge=0)
    zone_status_counts: dict[str, int]
    simulated: bool = True
    as_of: datetime


class CrowdAnalytics(APIModel):
    density_distribution: dict[str, int]
    average_density_pct: float = Field(ge=0)
    busiest_zone_id: str
    busiest_zone_name: str
    simulated: bool = True
    as_of: datetime


class IncidentAnalytics(APIModel):
    total_incidents: int = Field(ge=0)
    active_by_priority: dict[str, int]
    status_counts: dict[str, int]
    simulated: bool = True
    as_of: datetime
