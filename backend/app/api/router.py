from fastapi import APIRouter, Depends

from app.api.routes import analytics, health, incidents, occupancy, predictions, routes, visitor, zones
from app.core.security import require_organizer_access

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health.router)
api_v1_router.include_router(visitor.router)

organizer_deps = [Depends(require_organizer_access)]
api_v1_router.include_router(zones.router, dependencies=organizer_deps)
api_v1_router.include_router(occupancy.router, dependencies=organizer_deps)
api_v1_router.include_router(predictions.router, dependencies=organizer_deps)
api_v1_router.include_router(routes.router, dependencies=organizer_deps)
api_v1_router.include_router(incidents.router, dependencies=organizer_deps)
api_v1_router.include_router(analytics.router, dependencies=organizer_deps)
