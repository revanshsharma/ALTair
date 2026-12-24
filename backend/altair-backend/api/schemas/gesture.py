"""Gesture system request / response schemas."""

from typing import Optional

from pydantic import BaseModel, Field


class GestureActionRequest(BaseModel):
    gesture: str = Field(..., description="Gesture identifier e.g. 'pinch_click', 'swipe_left'")
    confidence: float = Field(..., ge=0.0, le=1.0)
    x: Optional[float] = None
    y: Optional[float] = None
    metadata: Optional[dict] = None


class GestureActionResponse(BaseModel):
    gesture: str
    action_taken: str
    success: bool
    message: Optional[str] = None


class GestureStateResponse(BaseModel):
    active: bool
    paused: bool
    current_gesture: Optional[str] = None
    confidence: Optional[float] = None
