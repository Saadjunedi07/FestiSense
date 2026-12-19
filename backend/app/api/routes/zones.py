from fastapi import APIRouter, Depends, Query, status

from app.dependencies import Services, get_services
from app.schemas.zones import ZoneCreate, ZoneResponse, ZoneUpdate

router = APIRouter(prefix="/zones", tags=["zones"])


@router.get("", response_model=list[ZoneResponse], summary="List simulated festival zones")
def list_zones(
    density_status: str | None = Query(default=None, description="Optional density status filter."),
    services: Services = Depends(get_services),
) -> list[ZoneResponse]:
    return services.zones.list_zones(density_status)


@router.post("", response_model=ZoneResponse, status_code=status.HTTP_201_CREATED, summary="Create a festival zone")
def create_zone(payload: ZoneCreate, services: Services = Depends(get_services)) -> ZoneResponse:
    return services.zones.create_zone(payload)


@router.get("/{zone_id}", response_model=ZoneResponse, summary="Get a festival zone")
def get_zone(zone_id: str, services: Services = Depends(get_services)) -> ZoneResponse:
    return services.zones.get_response(zone_id)


@router.patch("/{zone_id}", response_model=ZoneResponse, summary="Update zone configuration")
def update_zone(
    zone_id: str, payload: ZoneUpdate, services: Services = Depends(get_services)
) -> ZoneResponse:
    return services.zones.update_zone(zone_id, payload)
