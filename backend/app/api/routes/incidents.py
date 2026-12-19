from fastapi import APIRouter, Depends, Query, status

from app.dependencies import Services, get_services
from app.schemas.incidents import (
    IncidentCreate,
    IncidentResponse,
    IncidentUpdate,
    TimelineCreate,
)

router = APIRouter(prefix="/incidents", tags=["incidents"])


@router.get("", response_model=list[IncidentResponse], summary="List simulated incidents")
def list_incidents(
    incident_status: str | None = Query(default=None, alias="status"),
    priority: str | None = None,
    zone_id: str | None = None,
    services: Services = Depends(get_services),
) -> list[IncidentResponse]:
    return services.incidents.list(incident_status, priority, zone_id)


@router.post("", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED, summary="Report an incident")
def create_incident(payload: IncidentCreate, services: Services = Depends(get_services)) -> IncidentResponse:
    return services.incidents.create(payload)


@router.get("/{incident_id}", response_model=IncidentResponse, summary="Get an incident")
def get_incident(incident_id: str, services: Services = Depends(get_services)) -> IncidentResponse:
    return services.incidents.get_response(incident_id)


@router.patch("/{incident_id}", response_model=IncidentResponse, summary="Update incident workflow")
def update_incident(
    incident_id: str, payload: IncidentUpdate, services: Services = Depends(get_services)
) -> IncidentResponse:
    return services.incidents.update(incident_id, payload)


@router.post("/{incident_id}/timeline", response_model=IncidentResponse, summary="Add an incident timeline note")
def add_timeline_note(
    incident_id: str, payload: TimelineCreate, services: Services = Depends(get_services)
) -> IncidentResponse:
    return services.incidents.add_timeline(incident_id, payload)
