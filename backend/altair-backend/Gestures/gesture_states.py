"""
A.L.T.A.I.R — Gesture state machine.

Tracks gesture transitions to support hold, drag, and multi-gesture sequences.
"""

from enum import Enum
from typing import Optional

from core.logger import get_logger

logger = get_logger(__name__)


class GesturePhase(str, Enum):
    IDLE = "idle"
    DETECTED = "detected"
    HOLDING = "holding"
    DRAGGING = "dragging"
    RELEASED = "released"


class GestureStateMachine:
    """
    Simple state machine for multi-phase gesture tracking.

    Transitions:
        IDLE → DETECTED → HOLDING → DRAGGING → RELEASED → IDLE
    """

    def __init__(self) -> None:
        self.phase: GesturePhase = GesturePhase.IDLE
        self.current_gesture: Optional[str] = None
        self.hold_frames: int = 0
        self.hold_threshold: int = 5

    def update(self, gesture: Optional[str]) -> GesturePhase:
        """
        Feed the latest detected gesture and return the current phase.

        Args:
            gesture: Gesture name or None if no gesture is detected.

        Returns:
            The current GesturePhase after the transition.
        """
        if gesture is None:
            if self.phase in (GesturePhase.HOLDING, GesturePhase.DRAGGING):
                self.phase = GesturePhase.RELEASED
                logger.debug("Gesture released: %s", self.current_gesture)
            else:
                self.phase = GesturePhase.IDLE
                self.current_gesture = None
                self.hold_frames = 0
            return self.phase

        if gesture != self.current_gesture:
            self.current_gesture = gesture
            self.hold_frames = 0
            self.phase = GesturePhase.DETECTED
            logger.debug("Gesture detected: %s", gesture)
        else:
            self.hold_frames += 1
            if self.hold_frames >= self.hold_threshold:
                if self.current_gesture == "pinch_click":
                    self.phase = GesturePhase.DRAGGING
                else:
                    self.phase = GesturePhase.HOLDING
                logger.debug("Gesture %s → %s (frames=%d)", gesture, self.phase, self.hold_frames)

        return self.phase
