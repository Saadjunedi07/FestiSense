
from fastapi import APIRouter, Depends

from app.dependencies import Services, get_services
from app.schemas.routes import (
    RouteRecommendationRequest,
    RouteRecommendationResponse,
)
from app.schemas.visitor import (
    AccessibilityFeature,
    VisitorNavigationRequest,
    VisitorPlace,
    VisitorSummary,
)

router = APIRouter(prefix="/visitor", tags=["visitor"])


def _overall_crowd_status(
    overall_density_pct: float,
) -> tuple[str, str]:
    if overall_density_pct >= 90:
        return "Overload", "High crowd density; follow diversion signage"
    if overall_density_pct >= 75:
        return "Warning", "Elevated crowd density in key plazas"
    if overall_density_pct >= 60:
        return "Moderate", "Steady flow across festival zones"

    return "Optimal", "Smooth flow across all zones"


@router.get(
    "/summary",
    response_model=VisitorSummary,
    summary="Get visitor-safe simulated festival summary",
)
def visitor_summary(
    services: Services = Depends(get_services),
) -> VisitorSummary:
    zones = services.repository.list_zones()

    active_visitors = sum(zone.occupancy for zone in zones)
    total_capacity = max(1, sum(zone.capacity for zone in zones))

    overall_density_pct = round(
        (active_visitors / total_capacity) * 100,
        2,
    )

    crowd_status, crowd_status_detail = _overall_crowd_status(
        overall_density_pct
    )

    average_wait_minutes = (
        round(
            sum(
                max(2.0, services.zones.density_pct(zone) * 0.2)
                for zone in zones
            ) / len(zones),
            1,
        )
        if zones
        else 0.0
    )

    return VisitorSummary(
        crowd_status=crowd_status,
        crowd_status_detail=crowd_status_detail,
        overall_density_pct=overall_density_pct,
        active_visitors=active_visitors,
        total_capacity=total_capacity,
        average_wait_minutes=average_wait_minutes,
        open_zones_count=len(zones),
        as_of=services.repository.as_of,
    )


@router.get(
    "/places",
    response_model=list[VisitorPlace],
    summary="List visitor-safe simulated places",
)
def visitor_places(
    services: Services = Depends(get_services),
) -> list[VisitorPlace]:
    results = []
    zones = {
        zone.id: zone
        for zone in services.repository.list_zones()
    }

    for place in services.repository.places:
        density = None
        zone_id = place.get("zone_id")

        if zone_id in zones:
            density = services.zones.density_pct(zones[zone_id])

        results.append(
            VisitorPlace(
                **place,
                crowd_pct=density,
            )
        )

    return results


@router.get(
    "/accessibility",
    response_model=list[AccessibilityFeature],
    summary="List simulated accessibility features",
)
def accessibility_features(
    services: Services = Depends(get_services),
) -> list[AccessibilityFeature]:
    return [
        AccessibilityFeature(**feature)
        for feature in services.repository.accessibility_features
    ]


@router.post(
    "/navigation",
    response_model=RouteRecommendationResponse,
    summary="Get visitor route recommendations",
)
def visitor_navigation(
    payload: VisitorNavigationRequest,
    services: Services = Depends(get_services),
) -> RouteRecommendationResponse:
    return services.routes.recommend(
        RouteRecommendationRequest(
            origin_id=payload.origin_id,
            destination_id=payload.destination_id,
            preference=payload.preference,
            accessibility_required=(
                payload.accessibility_mode
                or payload.preference == "accessibility"
            ),
            max_alternatives=payload.max_alternatives,
        )
    )
