from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_v1_router
from app.api.routes.health import router as health_router
from app.core.config import get_settings
from app.core.errors import DomainError, domain_error_handler
from app.dependencies import Services


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title="FestiSense Shared API",
        version="0.1.0",
        description=(
            "Shared organizer and visitor API backed by deterministic simulated festival data. "
            "No cloud, credential, Gemini, Bedrock, or agent integration is active."
        ),
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None if settings.is_production else "/redoc",
        openapi_url=None if settings.is_production else "/openapi.json",
    )
    application.state.services = Services()

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "geolocation=(), microphone=(), camera=()"
        )
        if request.url.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
        if settings.is_production:
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
            )
        return response

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Content-Type", "Accept", "Origin", "Authorization"],
    )
    application.add_exception_handler(DomainError, domain_error_handler)
    application.include_router(health_router, prefix="/api")
    application.include_router(api_v1_router)
    return application


app = create_app()
