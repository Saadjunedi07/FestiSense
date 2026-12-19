from dataclasses import dataclass

from fastapi import Request
from fastapi.responses import JSONResponse


@dataclass
class DomainError(Exception):
    detail: str
    status_code: int = 400
    code: str = "domain_error"


class NotFoundError(DomainError):
    def __init__(self, resource: str, resource_id: str):
        super().__init__(
            detail=f"{resource} '{resource_id}' was not found.",
            status_code=404,
            code="not_found",
        )


class ConflictError(DomainError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=409, code="conflict")


class RouteUnavailableError(DomainError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=422, code="route_unavailable")


async def domain_error_handler(_: Request, exc: DomainError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "code": exc.code},
    )
