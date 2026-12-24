"""Voice system request / response schemas."""

from typing import Optional

from pydantic import BaseModel, Field


class VoiceProcessRequest(BaseModel):
    audio_base64: Optional[str] = None
    text_input: Optional[str] = None
    language: str = "en-US"
    session_id: Optional[str] = None
    synthesize_response: bool = True


class VoiceProcessResponse(BaseModel):
    transcript: str
    intent: Optional[str] = None
    response_text: str
    tts_audio_base64: Optional[str] = None
    session_id: str


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4096)
    voice: str = "default"
    speed: float = Field(1.0, ge=0.5, le=2.0)


class WakeWordStatusResponse(BaseModel):
    active: bool
    wake_word: str
    listening: bool
