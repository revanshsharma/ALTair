"""
A.L.T.A.I.R — Wake-word detector.

Listens for the configured wake word using simple energy-based detection
as a starter. Plug in Porcupine or Vosk for production-grade detection.
"""

import asyncio
import threading
from typing import Callable, Optional

from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)


class WakeWordDetector:
    """
    Wake-word listener.

    Default: keyword spotting via SpeechRecognition.
    Replacement path: swap _listen_loop() for a Porcupine / Vosk loop.
    """

    def __init__(self) -> None:
        self.wake_word: str = settings.WAKE_WORD.lower()
        self.is_active: bool = False
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._callbacks: list[Callable[[str], None]] = []

    def on_wake(self, callback: Callable[[str], None]) -> None:
        """Register a callback to invoke when the wake word is detected."""
        self._callbacks.append(callback)

    async def start(self) -> None:
        """Start the wake-word listener in a background thread."""
        if self.is_active:
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._listen_loop, daemon=True)
        self._thread.start()
        self.is_active = True
        logger.info("Wake-word listener started for word: '%s'", self.wake_word)

    async def stop(self) -> None:
        """Stop the wake-word listener."""
        self._stop_event.set()
        self.is_active = False
        logger.info("Wake-word listener stopped.")

    def _listen_loop(self) -> None:
        """
        Continuous listening loop.

        Uses SpeechRecognition with Google STT as a simple keyword spotter.
        Replace with Porcupine for low-latency, offline wake-word detection.
        """
        try:
            import speech_recognition as sr

            recogniser = sr.Recognizer()
            mic = sr.Microphone(sample_rate=settings.VOICE_SAMPLE_RATE)

            with mic as source:
                recogniser.adjust_for_ambient_noise(source, duration=1)

            while not self._stop_event.is_set():
                try:
                    with mic as source:
                        audio = recogniser.listen(source, timeout=3, phrase_time_limit=4)
                    text = recogniser.recognize_google(audio, language=settings.VOICE_LANGUAGE).lower()
                    logger.debug("Wake listener heard: %s", text)
                    if self.wake_word in text:
                        logger.info("Wake word detected: '%s'", self.wake_word)
                        for cb in self._callbacks:
                            try:
                                cb(text)
                            except Exception as exc:
                                logger.warning("Wake callback error: %s", exc)
                except Exception:
                    pass
        except Exception as exc:
            logger.error("Wake-word listener crashed: %s", exc)
            self.is_active = False
