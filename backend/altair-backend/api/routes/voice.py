"""
Voice system routes.

POST /voice/process  — Process audio or text input through the voice pipeline.
POST /voice/tts      — Convert text to speech (returns base64 audio).
GET  /voice/status   — Current wake-word / listening state.
POST /voice/wake     — Enable or disable the wake-word listener.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException

from api.dependencies.common import get_voice_pipeline
from api.schemas.voice import (
    TTSRequest,
    VoiceProcessRequest,
    VoiceProcessResponse,
    WakeWordStatusResponse,
)
from core.logger import get_logger
from voice.speech_pipeline import SpeechPipeline

logger = get_logger(__name__)
router = APIRouter()


@router.post("/process", response_model=VoiceProcessResponse)
async def process_voice(
    request: VoiceProcessRequest,
    pipeline: SpeechPipeline = Depends(get_voice_pipeline),
) -> VoiceProcessResponse:
    """Process incoming voice audio or text through the speech pipeline."""
    session_id = request.session_id or str(uuid.uuid4())
    try:
        result = await pipeline.process(request)
        result.session_id = session_id
        return result
    except Exception as exc:
        logger.error("Voice processing error: %s", exc)
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/tts")
async def text_to_speech(
    request: TTSRequest,
    pipeline: SpeechPipeline = Depends(get_voice_pipeline),
) -> dict:
    """Convert text to speech. Returns base64-encoded WAV audio."""
    try:
        audio_b64 = await pipeline.synthesise(request.text, voice=request.voice, speed=request.speed)
        return {"audio_base64": audio_b64, "format": "wav"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/status", response_model=WakeWordStatusResponse)
async def voice_status(
    pipeline: SpeechPipeline = Depends(get_voice_pipeline),
) -> WakeWordStatusResponse:
    """Return the current voice / wake-word listener status."""
    return await pipeline.get_status()


@router.post("/wake")
async def set_wake_word(
    active: bool,
    pipeline: SpeechPipeline = Depends(get_voice_pipeline),
) -> dict:
    """Enable or disable the wake-word listener."""
    await pipeline.set_wake_word_active(active)
    return {"active": active, "message": f"Wake-word listener {'enabled' if active else 'disabled'}"}
