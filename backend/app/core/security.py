import hmac

from fastapi import Depends, Header, HTTPException, status

from app.core.config import Settings, get_settings


def require_organizer_access(
    authorization: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> str:
    """Enforce bearer token auth on organizer and mutating endpoints when enabled."""
    if not settings.organizer_auth_enabled:
        return "development-anonymous"

    expected_token = settings.organizer_api_token.strip()
    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Organizer API authentication is enabled but FESTISENSE_ORGANIZER_API_TOKEN is not configured.",
        )

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or malformed organizer Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    provided_token = authorization[len("Bearer ") :].strip()
    if not provided_token or not hmac.compare_digest(provided_token, expected_token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid organizer credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return "organizer"
