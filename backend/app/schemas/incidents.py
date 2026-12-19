from datetime import datetime
from typing import Literal

from pydantic import Field, model_validator

from app.schemas.common import APIModel


IncidentPriority = Literal["Critical", "High", "Medium", "Low"]
IncidentStatus = Literal["Active", "In Progress", "Dispatched", "Resolved"]


class IncidentTimelineEntry(APIModel):
    at: datetime
    note: str = Field(min_length=2, max_length=1_000)
    source: str = "operator"


class IncidentCreate(APIModel):
    type: str = Field(min_length=3, max_length=150)
    zone_id: str = Field(min_length=2, max_length=100)
    sector_detail: str = Field(min_length=2, max_length=250)
    priority: IncidentPriority
    description: str = Field(min_length=5, max_length=2_000)
    assigned_staff: str = Field(default="Unassigned", min_length=2, max_length=150)


class IncidentUpdate(APIModel):
    status: IncidentStatus | None = None
    priority: IncidentPriority | None = None
    assigned_staff: str | None = Field(default=None, min_length=2, max_length=150)
    resolution_notes: str | None = Field(default=None, max_length=2_000)

    @model_validator(mode="after")
    def has_change(self) -> "IncidentUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one incident field must be supplied.")
        return self


class TimelineCreate(APIModel):
    note: str = Field(min_length=2, max_length=1_000)
    source: str = Field(default="operator", min_length=2, max_length=100)


class IncidentResponse(IncidentCreate):
    id: str
    zone_name: str
    status: IncidentStatus
    reported_at: datetime
    timeline: list[IncidentTimelineEntry]
    resolution_notes: str = ""
    simulated: bool = True
