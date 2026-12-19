from fastapi import APIRouter, Depends, HTTPException, Query

from app.dependencies import Services, get_services
from app.schemas.predictions import PredictionResponse, ZonePredictionSummary

router = APIRouter(tags=["predictions"])


@router.get("/zones/{zone_id}/density", response_model=PredictionResponse, summary="Get current density with a 15 minute forecast")
def zone_density(zone_id: str, services: Services = Depends(get_services)) -> PredictionResponse:
    return services.predictions.predict(zone_id, 15)


@router.get("/zones/{zone_id}/predictions", response_model=PredictionResponse, summary="Get deterministic crowd forecast")
def zone_prediction(
    zone_id: str,
    minutes: int = Query(default=30, ge=15, le=30),
    services: Services = Depends(get_services),
) -> PredictionResponse:
    if minutes not in (15, 30):
        raise HTTPException(status_code=422, detail="Prediction horizon must be either 15 or 30 minutes.")
    return services.predictions.predict(zone_id, minutes)


@router.get("/predictions", response_model=list[ZonePredictionSummary], summary="Get 15 and 30 minute forecasts for all zones")
def all_predictions(services: Services = Depends(get_services)) -> list[ZonePredictionSummary]:
    return services.predictions.all_predictions()
