"""
A.L.T.A.I.R — Speech pipeline.

Orchestrates speech recognition, intent classification, LLM response,
and TTS synthesis into a single async pipeline.
"""

import asyncio
import base64
import uuid
from typing import Optional

from api.schemas.voice import VoiceProcessRequest, VoiceProcessResponse, WakeWordStatusResponse
from core.config import settings
from core.logger import get_logger
from voice.tts_engine import TTSEngine
from voice.wakeword import WakeWordDetector

logger = get_logger(__name__)


class SpeechPipeline:
    """
    Full voice processing pipeline.

    Flow:
        audio/text input → STT → intent classification → LLM → TTS → response
    """

    def __init__(self) -> None:
        self._tts = TTSEngine()
        self._wake = WakeWordDetector()
        self._listening = False

    async def process(self, request: VoiceProcessRequest) -> VoiceProcessResponse:
        """
        Process a voice request end-to-end.

        Accepts either base64-encoded audio or a pre-transcribed text string.
        """
        session_id = request.session_id or str(uuid.uuid4())

        # --- Step 1: Transcribe ---
        if request.text_input:
            transcript = request.text_input
        elif request.audio_base64:
            transcript = await self._transcribe(request.audio_base64, request.language)
        else:
            transcript = ""

        if not transcript:
            return VoiceProcessResponse(
                transcript="",
                response_text="I didn't catch that.",
                session_id=session_id,
            )

        logger.info("Voice transcript: %s", transcript[:120])

        # --- Step 2: Generate response ---
        response_text = await self._generate_response(transcript, session_id)

        # --- Step 3: TTS ---
        tts_audio: Optional[str] = None
        if request.synthesize_response:
            try:
                tts_audio = await self._tts.synthesise(response_text)
            except Exception as exc:
                logger.warning("TTS failed: %s", exc)

        return VoiceProcessResponse(
            transcript=transcript,
            response_text=response_text,
            tts_audio_base64=tts_audio,
            session_id=session_id,
        )

    async def synthesise(self, text: str, voice: str = "default", speed: float = 1.0) -> str:
        """Convert text to base64 WAV audio."""
        return await self._tts.synthesise(text, voice=voice, speed=speed)

    async def get_status(self) -> WakeWordStatusResponse:
        """Return current voice pipeline status."""
        return WakeWordStatusResponse(
            active=self._wake.is_active,
            wake_word=settings.WAKE_WORD,
            listening=self._listening,
        )

    async def set_wake_word_active(self, active: bool) -> None:
        """Enable or disable the wake-word listener."""
        if active:
            await self._wake.start()
        else:
            await self._wake.stop()

    async def _transcribe(self, audio_b64: str, language: str) -> str:
        """
        Transcribe base64-encoded audio using SpeechRecognition.

        Decodes the audio, saves to a temp WAV file, and runs STT.
        """
        import io
        import speech_recognition as sr

        audio_bytes = base64.b64decode(audio_b64)
        recogniser = sr.Recognizer()

        loop = asyncio.get_event_loop()

        def _run() -> str:
            with sr.AudioFile(io.BytesIO(audio_bytes)) as source:
                audio = recogniser.record(source)
            return recogniser.recognize_google(audio, language=language)

        try:
            return await loop.run_in_executor(None, _run)
        except sr.UnknownValueError:
            logger.warning("STT: speech not understood")
            return ""
        except sr.RequestError as exc:
            logger.error("STT service error: %s", exc)
            return ""

    async def _generate_response(self, text: str, session_id: str) -> str:
        """Generate an LLM response for the transcribed input."""
        from api.dependencies.common import get_llm_manager, get_memory_manager

        llm = get_llm_manager()
        memory = get_memory_manager()
        context = await memory.get_context(session_id)
        reply = await llm.generate(prompt=text, context=context)
        await memory.store_exchange(session_id, text, reply)
        return reply
