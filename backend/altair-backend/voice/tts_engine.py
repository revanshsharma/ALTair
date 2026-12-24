"""
A.L.T.A.I.R — TTS Engine.

Abstraction layer for text-to-speech synthesis.
Default implementation uses pyttsx3 (offline).
Swap the backend by overriding _synthesise_impl().
"""

import asyncio
import base64
import io
from typing import Optional

from core.logger import get_logger

logger = get_logger(__name__)


class TTSEngine:
    """
    Text-to-speech engine wrapper.

    Backends:
      - pyttsx3 (default, offline, cross-platform)
      - Placeholder hooks for Coqui TTS, ElevenLabs, etc.
    """

    def __init__(self, backend: str = "pyttsx3") -> None:
        self.backend = backend
        self._engine = None

    def _get_engine(self):
        """Lazily initialise pyttsx3 to avoid startup overhead."""
        if self._engine is None:
            try:
                import pyttsx3

                self._engine = pyttsx3.init()
                logger.info("pyttsx3 TTS engine initialised")
            except Exception as exc:
                logger.warning("pyttsx3 init failed: %s", exc)
        return self._engine

    async def synthesise(self, text: str, voice: str = "default", speed: float = 1.0) -> str:
        """
        Synthesise text and return base64-encoded WAV audio.

        Falls back to an empty string if TTS is unavailable.
        """
        loop = asyncio.get_event_loop()
        try:
            audio_bytes = await loop.run_in_executor(None, self._synthesise_impl, text, speed)
            return base64.b64encode(audio_bytes).decode("utf-8")
        except Exception as exc:
            logger.warning("TTS synthesis failed: %s", exc)
            return ""

    def _synthesise_impl(self, text: str, speed: float = 1.0) -> bytes:
        """Synchronous TTS implementation — runs in a thread pool."""
        import pyttsx3
        import tempfile
        import os

        engine = pyttsx3.init()
        engine.setProperty("rate", int(200 * speed))

        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            tmp_path = f.name

        try:
            engine.save_to_file(text, tmp_path)
            engine.runAndWait()
            with open(tmp_path, "rb") as f:
                return f.read()
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
            engine.stop()
