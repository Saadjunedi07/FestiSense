from fastapi import APIRouter, Depends, status

from app.dependencies import Services, get_services
from app.schemas.occupancy import OccupancyCreate, OccupancyRecord

router = APIRouter(prefix="/zones/{zone_id}/occupancy", tags=["occupancy"])


@router.post("", response_model=OccupancyRecord, status_code=status.HTTP_201_CREATED, summary="Record simulated zone occupancy")
def record_occupancy(
    zone_id: str, payload: OccupancyCreate, services: Services = Depends(get_services)
) -> OccupancyRecord:
    return services.occupancy.record(zone_id, payload)


@router.get("/history", response_model=list[OccupancyRecord], summary="Get simulated occupancy history")
def occupancy_history(zone_id: str, services: Services = Depends(get_services)) -> list[OccupancyRecord]:
    return services.occupancy.history(zone_id)
