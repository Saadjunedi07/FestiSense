from fastapi import APIRouter, Depends

from app.dependencies import Services, get_services
from app.schemas.analytics import CrowdAnalytics, DashboardAnalytics, IncidentAnalytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/dashboard", response_model=DashboardAnalytics, summary="Get simulated dashboard analytics")
def dashboard(services: Services = Depends(get_services)) -> DashboardAnalytics:
    return services.analytics.dashboard()


@router.get("/crowd", response_model=CrowdAnalytics, summary="Get simulated crowd analytics")
def crowd(services: Services = Depends(get_services)) -> CrowdAnalytics:
    return services.analytics.crowd()


@router.get("/incidents", response_model=IncidentAnalytics, summary="Get simulated incident analytics")
def incidents(services: Services = Depends(get_services)) -> IncidentAnalytics:
    return services.analytics.incidents()
