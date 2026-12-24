"""
A.L.T.A.I.R — Gesture Router.

Receives raw landmark data from the tracker and classifies it into
named gesture events that the gesture engine can dispatch.
"""

from typing import Any, Dict, List, Optional

from core.logger import get_logger

logger = get_logger(__name__)

# MediaPipe landmark indices
_WRIST = 0
_INDEX_TIP = 8
_INDEX_MCP = 5
_THUMB_TIP = 4
_THUMB_MCP = 2
_MIDDLE_TIP = 12
_RING_TIP = 16
_PINKY_TIP = 20


def _dist(a: Dict, b: Dict) -> float:
    return ((a["x"] - b["x"]) ** 2 + (a["y"] - b["y"]) ** 2) ** 0.5


def classify(landmarks: List[Dict[str, float]]) -> Optional[str]:
    """
    Classify hand landmarks into a named gesture.

    Returns the gesture name or None if no confident match.
    """
    if not landmarks or len(landmarks) < 21:
        return None

    lm = landmarks
    pinch_dist = _dist(lm[_THUMB_TIP], lm[_INDEX_TIP])

    # Pinch detection
    if pinch_dist < 0.05:
        return "pinch_click"

    # Scroll — two fingers extended upward
    index_up = lm[_INDEX_TIP]["y"] < lm[_INDEX_MCP]["y"]
    middle_up = lm[_MIDDLE_TIP]["y"] < lm[_INDEX_MCP]["y"]

    if index_up and middle_up:
        wrist_y = lm[_WRIST]["y"]
        index_y = lm[_INDEX_TIP]["y"]
        if index_y < wrist_y - 0.1:
            return "two_finger_scroll_up"
        elif index_y > wrist_y + 0.1:
            return "two_finger_scroll_down"

    # Open palm
    fingers_up = sum(
        1
        for tip_idx in [_INDEX_TIP, _MIDDLE_TIP, _RING_TIP, _PINKY_TIP]
        if lm[tip_idx]["y"] < lm[_INDEX_MCP]["y"]
    )
    if fingers_up >= 4:
        return "open_palm"

    # Fist
    if fingers_up == 0 and pinch_dist > 0.1:
        return "fist"

    return None
