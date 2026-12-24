"""
WS /ws/status — Live system telemetry broadcast.

Clients receive a JSON status snapshot every TELEMETRY_INTERVAL seconds.
"""

import asyncio
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from core.config import settings
from core.logger import get_logger
from core.state_manager import state_manager
from tools.system_tools import SystemTools

logger = get_logger(__name__)
router = APIRouter()

_system = SystemTools()
_connections: list[WebSocket] = []


async def _broadcast(payload: dict) -> None:
    dead = []
    for ws in list(_connections):
        try:
            await ws.send_json(payload)
        except Exception:
            dead.append(ws)
    for ws in dead:
        _connections.remove(ws)


async def _telemetry_loop() -> None:
    """Background task that emits telemetry to all connected clients."""
    while True:
        await asyncio.sleep(settings.TELEMETRY_INTERVAL)
        if not _connections:
            continue
        try:
            status = await _system.get_status()
            sys_state = await state_manager.get_state()
            payload = {
                "type": "telemetry",
                "system": status.model_dump(),
                "altair": {
                    "voice": sys_state.voice,
                    "gesture": sys_state.gesture,
                    "llm": sys_state.llm,
                    "listening": sys_state.listening,
                    "gesture_paused": sys_state.gesture_paused,
                    "active_model": sys_state.active_llm_model,
                    "active_provider": sys_state.active_llm_provider,
                },
            }
            await _broadcast(payload)
        except Exception as exc:
            logger.warning("Telemetry broadcast error: %s", exc)


_loop_task: asyncio.Task | None = None


@router.websocket("/ws/status")
async def ws_status(websocket: WebSocket) -> None:
    """Stream live system telemetry to the client."""
    global _loop_task

    await websocket.accept()
    _connections.append(websocket)
    logger.info("WebSocket /ws/status connected. Total: %d", len(_connections))

    if _loop_task is None or _loop_task.done():
        _loop_task = asyncio.create_task(_telemetry_loop())

    try:
        while True:
            # Keep connection alive; client can send pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        _connections.remove(websocket)
        logger.info("WebSocket /ws/status disconnected. Total: %d", len(_connections))
