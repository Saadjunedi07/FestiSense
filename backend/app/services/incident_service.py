
from datetime import datetime, timezone

from app.core.errors import ConflictError, NotFoundError
from app.models.domain import Incident
from app.repositories.base import FestivalRepositoryProtocol
from app.schemas.incidents import (
    IncidentCreate,
    IncidentResponse,
    IncidentTimelineEntry,
    IncidentUpdate,
    TimelineCreate,
)
from app.services.zone_service import ZoneService


class IncidentService:
    _ALLOWED_TRANSITIONS = {
        "Active": {"In Progress", "Dispatched", "Resolved"},
        "Dispatched": {"In Progress", "Resolved"},
        "In Progress": {"Dispatched", "Resolved"},
        "Resolved": set(),
    }

    def __init__(
        self,
        repository: FestivalRepositoryProtocol,
        zones: ZoneService,
    ) -> None:
        self.repository = repository
        self.zones = zones

    def _to_response(self, incident: Incident) -> IncidentResponse:
        zone = self.zones.get_zone(incident.zone_id)

        return IncidentResponse(
            id=incident.id,
            type=incident.type,
            zone_id=incident.zone_id,
            zone_name=zone.name,
            sector_detail=incident.sector_detail,
            priority=incident.priority,
            status=incident.status,
            description=incident.description,
            assigned_staff=incident.assigned_staff,
            reported_at=incident.reported_at,
            timeline=[
                IncidentTimelineEntry(**entry)
                for entry in incident.timeline
            ],
            resolution_notes=incident.resolution_notes,
        )

    def list(
        self,
        status: str | None = None,
        priority: str | None = None,
        zone_id: str | None = None,
    ) -> list[IncidentResponse]:
        incidents = self.repository.list_incidents()

        if status:
            incidents = [
                item for item in incidents
                if item.status.lower() == status.lower()
            ]

        if priority:
            incidents = [
                item for item in incidents
                if item.priority.lower() == priority.lower()
            ]

        if zone_id:
            incidents = [
                item for item in incidents
                if item.zone_id == zone_id
            ]

        incidents.sort(
            key=lambda item: item.reported_at,
            reverse=True,
        )

        return [self._to_response(item) for item in incidents]

    def get(self, incident_id: str) -> Incident:
        incident = self.repository.get_incident(incident_id)

        if incident is None:
            raise NotFoundError("Incident", incident_id)

        return incident

    def get_response(self, incident_id: str) -> IncidentResponse:
        return self._to_response(self.get(incident_id))

    def create(self, payload: IncidentCreate) -> IncidentResponse:
        self.zones.get_zone(payload.zone_id)

        now = datetime.now(timezone.utc)

        incident = Incident(
            id=self.repository.next_incident_id(),
            type=payload.type,
            zone_id=payload.zone_id,
            sector_detail=payload.sector_detail,
            priority=payload.priority,
            status="Active",
            description=payload.description,
            assigned_staff=payload.assigned_staff,
            reported_at=now,
            timeline=[
                {
                    "at": now,
                    "note": "Incident created through API.",
                    "source": "operator",
                }
            ],
        )

        self.repository.create_incident(incident)

        return self._to_response(incident)

    def update(
        self,
        incident_id: str,
        payload: IncidentUpdate,
    ) -> IncidentResponse:
        incident = self.get(incident_id)

        if payload.status and payload.status != incident.status:
            if payload.status not in self._ALLOWED_TRANSITIONS[incident.status]:
                raise ConflictError(
                    f"Incident cannot transition from "
                    f"'{incident.status}' to '{payload.status}'."
                )

            incident.status = payload.status
            incident.timeline.append(
                {
                    "at": datetime.now(timezone.utc),
                    "note": f"Status changed to {payload.status}.",
                    "source": "operator",
                }
            )

        if payload.assigned_staff:
            incident.assigned_staff = payload.assigned_staff

        if payload.priority and payload.priority != incident.priority:
            incident.priority = payload.priority
            incident.timeline.append(
                {
                    "at": datetime.now(timezone.utc),
                    "note": f"Priority changed to {payload.priority}.",
                    "source": "operator",
                }
            )

        if payload.resolution_notes is not None:
            incident.resolution_notes = payload.resolution_notes

        if not self.repository.save_incident(incident):
            raise ConflictError(
            "This incident was updated by another request. "
            "Please refresh and try again."
        )

        return self._to_response(incident)

    def add_timeline(
        self,
        incident_id: str,
        payload: TimelineCreate,
    ) -> IncidentResponse:
        incident = self.get(incident_id)

        incident.timeline.append(
            {
                "at": datetime.now(timezone.utc),
                "note": payload.note,
                "source": payload.source,
            }
        )

        if not self.repository.save_incident(incident):
            raise ConflictError(
         "This incident was updated by another request. "
          "Please refresh and try again."
        )

        return self._to_response(incident)
