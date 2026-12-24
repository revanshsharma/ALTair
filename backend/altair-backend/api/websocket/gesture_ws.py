"""
WS /ws/gestures — Real-time gesture event broadcast.

The gesture engine calls broadcast_gesture() whenever a gesture is detected.
Clients receive JSON events with gesture type, confidence, and cursor coords.
"""

import asyncio
import json
from typing import Any, Dict

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from core.logger import get_logger

logger = get_logger(__name__)
router = APIRouter()

_connections: list[WebSocket] = []


async def broadcast_gesture(event: Dict[str, Any]) -> None:
    """
    Broadcast a gesture event to all connected WebSocket clients.

    Called externally by the gesture engine when a gesture is detected.
    """
    dead = []
    for ws in list(_connections):
        try:
            await ws.send_json({"type": "gesture", **event})
        except Exception:
            dead.append(ws)
    for ws in dead:
        _connections.remove(ws)


@router.websocket("/ws/gestures")
async def ws_gestures(websocket: WebSocket) -> None:
    """
    Stream real-time gesture events to the client.

    Event format:
    {
        "type": "gesture",
        "gesture": "pinch_click",
        "confidence": 0.92,
        "x": 0.45,
        "y": 0.62,
        "action": "left_click",
        "timestamp": 1700000000.0
    }
    """
    await websocket.accept()
    _connections.append(websocket)
    logger.info("WebSocket /ws/gestures connected. Total: %d", len(_connections))

    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        if websocket in _connections:
            _connections.remove(websocket)
        logger.info("WebSocket /ws/gestures disconnected. Total: %d", len(_connections))
