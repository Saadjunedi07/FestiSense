from datetime import datetime
from typing import Literal

from pydantic import Field, field_validator

from app.schemas.common import APIModel
from app.schemas.routes import RoutePreference


VisitorRoutePreference = RoutePreference | Literal["accessible"]


class VisitorPlace(APIModel):
    id: str
    name: str
    category: str
    zone_id: str | None = None
    crowd_pct: float | None = Field(default=None, ge=0)
    accessibility_note: str
    simulated: bool = True


class AccessibilityFeature(APIModel):
    id: str
    name: str
    feature_type: str
    status: str
    details: str
    simulated: bool = True


class VisitorSummary(APIModel):
    crowd_status: str
    crowd_status_detail: str
    overall_density_pct: float = Field(ge=0)
    active_visitors: int = Field(ge=0)
    total_capacity: int = Field(gt=0)
    average_wait_minutes: float = Field(ge=0)
    open_zones_count: int = Field(ge=0)
    simulated: bool = True
    simulation_label: str = "simulated festival data"
    as_of: datetime


class VisitorNavigationRequest(APIModel):
    origin_id: str = Field(min_length=2, max_length=100)
    destination_id: str = Field(min_length=2, max_length=100)
    preference: VisitorRoutePreference = "optimal"
    accessibility_mode: bool = False
    max_alternatives: int = Field(default=1, ge=1, le=3)

    @field_validator("preference")
    @classmethod
    def normalize_preference(cls, value: VisitorRoutePreference) -> RoutePreference:
        if value == "accessible":
            return "accessibility"
        return value
