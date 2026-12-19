from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class APIModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HealthResponse(APIModel):
    status: str = "ok"
    service: str = "festisense-shared-backend"
    mode: str = "simulated"
    simulated: bool = True


class SimulationMetadata(APIModel):
    simulated: bool = True
    simulation_label: str = "simulated festival data"
    as_of: datetime = Field(description="Timestamp represented by the simulated data.")
