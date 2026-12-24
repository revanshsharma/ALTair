"""System control request / response schemas."""

from typing import Optional

from pydantic import BaseModel, Field


class OpenAppRequest(BaseModel):
    app_name: str = Field(..., min_length=1)


class OpenUrlRequest(BaseModel):
    url: str = Field(..., description="URL to open in default browser")


class VolumeRequest(BaseModel):
    level: int = Field(..., ge=0, le=100, description="Volume level 0–100")
    mute: Optional[bool] = None


class SystemStatusResponse(BaseModel):
    cpu_percent: float
    ram_percent: float
    ram_used_gb: float
    ram_total_gb: float
    disk_percent: float
    disk_used_gb: float
    disk_total_gb: float
    battery_percent: Optional[float] = None
    battery_plugged: Optional[bool] = None
    network_sent_mb: float
    network_recv_mb: float
    gpu_percent: Optional[float] = None
    uptime_seconds: float


class CommandResponse(BaseModel):
    success: bool
    message: str
    output: Optional[str] = None
