from typing import Literal

from pydantic import Field

from app.schemas.common import APIModel


RoutePreference = Literal[
    "optimal", "fastest", "least_crowded", "accessibility", "family", "emergency"
]


class RouteRecommendationRequest(APIModel):
    origin_id: str = Field(min_length=2, max_length=100)
    destination_id: str = Field(min_length=2, max_length=100)
    preference: RoutePreference = "optimal"
    accessibility_required: bool = False
    max_alternatives: int = Field(default=1, ge=1, le=3)


class RouteStep(APIModel):
    from_id: str
    to_id: str
    instruction: str
    distance_meters: int = Field(gt=0)
    duration_minutes: float = Field(gt=0)
    accessible: bool


class RecommendedRoute(APIModel):
    route_id: str
    preference: RoutePreference
    waypoints: list[str]
    steps: list[RouteStep]
    total_distance_meters: int = Field(gt=0)
    estimated_duration_minutes: float = Field(gt=0)
    crowd_exposure_pct: float = Field(ge=0)
    accessibility_compliant: bool
    rationale: str
    simulated: bool = True


class RouteRecommendationResponse(APIModel):
    origin_id: str
    destination_id: str
    routes: list[RecommendedRoute]
    simulated: bool = True
