"""
System control routes.

POST /system/open-app  — Open an installed application.
POST /system/open-url  — Open a URL in the default browser.
POST /system/volume    — Set system volume.
GET  /system/status    — Live telemetry (CPU, RAM, disk, battery, network).
"""

from fastapi import APIRouter, Depends, HTTPException

from api.schemas.system import (
    CommandResponse,
    OpenAppRequest,
    OpenUrlRequest,
    SystemStatusResponse,
    VolumeRequest,
)
from core.logger import get_logger
from tools.app_launcher import AppLauncher
from tools.system_tools import SystemTools

logger = get_logger(__name__)
router = APIRouter()

_launcher = AppLauncher()
_system = SystemTools()


@router.post("/open-app", response_model=CommandResponse)
async def open_app(request: OpenAppRequest) -> CommandResponse:
    """Open an installed application by name."""
    try:
        result = await _launcher.open_app(request.app_name)
        return CommandResponse(success=True, message=result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.error("open_app error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/open-url", response_model=CommandResponse)
async def open_url(request: OpenUrlRequest) -> CommandResponse:
    """Open a URL in the default system browser."""
    try:
        result = await _launcher.open_url(request.url)
        return CommandResponse(success=True, message=result)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/volume", response_model=CommandResponse)
async def set_volume(request: VolumeRequest) -> CommandResponse:
    """Set system volume level (0–100) or toggle mute."""
    try:
        result = await _system.set_volume(level=request.level, mute=request.mute)
        return CommandResponse(success=True, message=result)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/status", response_model=SystemStatusResponse)
async def system_status() -> SystemStatusResponse:
    """Return live system telemetry."""
    return await _system.get_status()


@router.get("/clipboard")
async def get_clipboard() -> dict:
    """Read the current clipboard contents."""
    from tools.clipboard_tools import ClipboardTools

    content = await ClipboardTools.read()
    return {"content": content}


@router.post("/clipboard")
async def set_clipboard(content: str) -> dict:
    """Write text to the clipboard."""
    from tools.clipboard_tools import ClipboardTools

    await ClipboardTools.write(content)
    return {"success": True, "message": "Clipboard updated"}
