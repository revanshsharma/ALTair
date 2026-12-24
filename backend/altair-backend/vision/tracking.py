"""
A.L.T.A.I.R — Hand tracking module.

Wraps MediaPipe Hands for continuous landmark tracking in a background thread.
Yields normalised (x, y) hand landmark dicts for the gesture engine to consume.
"""

import asyncio
import threading
from typing import Any, Callable, Dict, List, Optional

from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)


class HandTracker:
    """
    Real-time hand landmark tracker using MediaPipe.

    Usage:
        tracker = HandTracker()
        tracker.on_frame(my_callback)
        await tracker.start()
    """

    def __init__(self) -> None:
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._callbacks: List[Callable[[Dict[str, Any]], None]] = []

    def on_frame(self, callback: Callable[[Dict[str, Any]], None]) -> None:
        """Register a callback that receives landmark data on each frame."""
        self._callbacks.append(callback)

    async def start(self) -> None:
        """Start tracking in a daemon background thread."""
        if self._running:
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._track_loop, daemon=True)
        self._thread.start()
        self._running = True
        logger.info("Hand tracker started (camera index %d)", settings.CAMERA_INDEX)

    async def stop(self) -> None:
        """Stop the tracking thread."""
        self._stop_event.set()
        self._running = False
        logger.info("Hand tracker stopped.")

    def _track_loop(self) -> None:
        """Main tracking loop — runs in a separate thread."""
        try:
            import cv2
            import mediapipe as mp

            mp_hands = mp.solutions.hands
            cap = cv2.VideoCapture(settings.CAMERA_INDEX)

            with mp_hands.Hands(
                max_num_hands=1,
                min_detection_confidence=settings.GESTURE_CONFIDENCE,
                min_tracking_confidence=settings.GESTURE_CONFIDENCE,
            ) as hands:
                while not self._stop_event.is_set():
                    ret, frame = cap.read()
                    if not ret:
                        continue

                    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                    results = hands.process(rgb)

                    if results.multi_hand_landmarks:
                        for hand_landmarks in results.multi_hand_landmarks:
                            data = {
                                "landmarks": [
                                    {"x": lm.x, "y": lm.y, "z": lm.z}
                                    for lm in hand_landmarks.landmark
                                ]
                            }
                            for cb in self._callbacks:
                                try:
                                    cb(data)
                                except Exception as exc:
                                    logger.warning("Tracking callback error: %s", exc)

            cap.release()
        except Exception as exc:
            logger.error("Hand tracking loop crashed: %s", exc)
            self._running = False
