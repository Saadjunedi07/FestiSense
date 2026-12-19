
from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-backed configuration with safe development defaults."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="FESTISENSE_",
    )

    environment: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    workers: int = 1
    reload: bool = False

    repository_backend: Literal["memory", "dynamodb"] = "memory"
    
    dynamodb_table_name: str = "FestiSenseData"
    aws_region: str = "ap-southeast-2"

    cors_origins: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:3001,http://127.0.0.1:3001"
    )

    require_organizer_auth: bool = False
    organizer_api_token: str = ""

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() == "production"

    @property
    def organizer_auth_enabled(self) -> bool:
        return (
            self.is_production
            or self.require_organizer_auth
            or bool(self.organizer_api_token.strip())
        )

    @property
    def allowed_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
