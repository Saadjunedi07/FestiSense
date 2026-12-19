from fastapi import APIRouter, Depends

from app.dependencies import Services, get_services
from app.schemas.routes import RouteRecommendationRequest, RouteRecommendationResponse

router = APIRouter(prefix="/routes", tags=["routes"])


@router.post("/recommendations", response_model=RouteRecommendationResponse, summary="Recommend simulated pedestrian routes")
def recommend_route(
    payload: RouteRecommendationRequest, services: Services = Depends(get_services)
) -> RouteRecommendationResponse:
    return services.routes.recommend(payload)
