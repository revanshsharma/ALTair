"""
Gesture control routes.

POST /gesture/action  — Dispatch a gesture action.
GET  /gesture/state   — Current gesture engine state.
POST /gesture/pause   — Pause / resume gesture tracking.
"""

from fastapi import APIRouter, Depends, HTTPException

from api.dependencies.common import get_gesture_engine
from api.schemas.gesture import GestureActionRequest, GestureActionResponse, GestureStateResponse
from core.logger import get_logger
from vision.gesture_engine import GestureEngine

logger = get_logger(__name__)
router = APIRouter()


@router.post("/action", response_model=GestureActionResponse)
async def gesture_action(
    request: GestureActionRequest,
    engine: GestureEngine = Depends(get_gesture_engine),
) -> GestureActionResponse:
    """Execute a gesture action (click, drag, scroll, right-click, etc.)."""
    try:
        result = await engine.dispatch(request.gesture, x=request.x, y=request.y, confidence=request.confidence)
        return GestureActionResponse(
            gesture=request.gesture,
            action_taken=result.get("action", request.gesture),
            success=result.get("success", True),
            message=result.get("message"),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.error("Gesture dispatch error: %s", exc)
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/state", response_model=GestureStateResponse)
async def gesture_state(
    engine: GestureEngine = Depends(get_gesture_engine),
) -> GestureStateResponse:
    """Return the current gesture engine state."""
    return await engine.get_state()


@router.post("/pause")
async def pause_gesture(
    paused: bool,
    engine: GestureEngine = Depends(get_gesture_engine),
) -> dict:
    """Pause or resume gesture tracking."""
    await engine.set_paused(paused)
    return {"paused": paused, "message": f"Gesture tracking {'paused' if paused else 'resumed'}"}
