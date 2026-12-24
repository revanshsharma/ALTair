"""
A.L.T.A.I.R — Gesture Engine.

Receives raw gesture events from the MediaPipe hand-tracking layer,
maps them to OS actions, and optionally broadcasts via WebSocket.
"""

import asyncio
from typing import Any, Dict, Optional

from core.config import settings
from core.logger import get_logger
from vision.cursor_controller import CursorController

logger = get_logger(__name__)

_GESTURE_MAP: Dict[str, str] = {
    "pinch_click": "left_click",
    "double_pinch": "double_click",
    "pinch_hold": "drag_start",
    "pinch_release": "drag_end",
    "two_finger_scroll_up": "scroll_up",
    "two_finger_scroll_down": "scroll_down",
    "three_finger_tap": "right_click",
    "open_palm": "pause",
    "fist": "pause",
    "swipe_left": "go_back",
    "swipe_right": "go_forward",
}


class GestureState:
    active: bool = False
    paused: bool = False
    current_gesture: Optional[str] = None
    confidence: Optional[float] = None


class GestureEngine:
    """Maps detected gestures to cursor and OS actions."""

    def __init__(self) -> None:
        self._state = GestureState()
        self._cursor = CursorController()

    async def dispatch(
        self,
        gesture: str,
        x: Optional[float] = None,
        y: Optional[float] = None,
        confidence: float = 1.0,
    ) -> Dict[str, Any]:
        """
        Dispatch a gesture event.

        Args:
            gesture:    Gesture identifier (must be in _GESTURE_MAP or handled dynamically).
            x, y:       Normalised screen coordinates [0.0–1.0].
            confidence: Detection confidence score.

        Returns:
            Dict with 'action', 'success', and optional 'message'.
        """
        if self._state.paused:
            return {"action": "noop", "success": False, "message": "Gesture tracking is paused"}

        if confidence < settings.GESTURE_CONFIDENCE:
            return {
                "action": "noop",
                "success": False,
                "message": f"Confidence {confidence:.2f} below threshold {settings.GESTURE_CONFIDENCE}",
            }

        self._state.current_gesture = gesture
        self._state.confidence = confidence

        action = _GESTURE_MAP.get(gesture, gesture)
        logger.debug("Gesture: %s → action: %s (conf=%.2f)", gesture, action, confidence)

        try:
            result = await self._execute_action(action, x, y)
        except Exception as exc:
            logger.error("Gesture action error: %s", exc)
            return {"action": action, "success": False, "message": str(exc)}

        # Broadcast to WebSocket clients
        await self._broadcast(gesture=gesture, action=action, x=x, y=y, confidence=confidence)

        return {"action": action, "success": True, **result}

    async def _execute_action(
        self, action: str, x: Optional[float], y: Optional[float]
    ) -> Dict[str, Any]:
        """Execute the mapped action via the cursor controller."""
        if x is not None and y is not None:
            await self._cursor.move_to_normalised(x, y)

        if action == "left_click":
            await self._cursor.click()
        elif action == "double_click":
            await self._cursor.double_click()
        elif action == "right_click":
            await self._cursor.right_click()
        elif action == "drag_start":
            await self._cursor.drag_start()
        elif action == "drag_end":
            await self._cursor.drag_end()
        elif action == "scroll_up":
            await self._cursor.scroll(3)
        elif action == "scroll_down":
            await self._cursor.scroll(-3)
        elif action == "pause":
            await self.set_paused(True)
        return {}

    async def set_paused(self, paused: bool) -> None:
        self._state.paused = paused
        logger.info("Gesture tracking %s", "paused" if paused else "resumed")

    async def get_state(self):
        from api.schemas.gesture import GestureStateResponse

        return GestureStateResponse(
            active=self._state.active,
            paused=self._state.paused,
            current_gesture=self._state.current_gesture,
            confidence=self._state.confidence,
        )

    async def _broadcast(self, **kwargs) -> None:
        """Send gesture event to WebSocket clients."""
        try:
            import time
            from api.websocket.gesture_ws import broadcast_gesture

            await broadcast_gesture({**kwargs, "timestamp": time.time()})
        except Exception as exc:
            logger.debug("Gesture broadcast skipped: %s", exc)
