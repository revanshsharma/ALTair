"""Voice, vision and gesture routes.

Honest status in this build:
- Text input to voice goes through the normal chat flow and works.
- Audio input needs a speech-to-text engine. None is installed, so it answers 501.
- Vision needs an image model. None is connected, so it answers 501.
- Gesture control needs the gesture.control permission and an OS actuator.
  The actuator is not built here, so it answers 501 even when permitted.
Nothing here pretends to succeed.
"""

from __future__ import annotations

import base64
import binascii

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import Settings
from app.core.errors import AtlasError
from app.core.orchestrator import run_chat
from app.core.permissions import require_capability
from app.deps import get_db, get_providers, get_settings
from app.intelligence.provider_manager import ProviderManager
from app.schemas.api import ChatResponse, GestureRequest, VisionRequest, VoiceRequest

voice_router = APIRouter(tags=["voice"])
vision_router = APIRouter(tags=["vision"])
gesture_router = APIRouter(tags=["gesture"])


@voice_router.post("/voice", dependencies=[Depends(require_capability("voice"))])
def voice(
    body: VoiceRequest,
    db: Session = Depends(get_db),
    providers: ProviderManager = Depends(get_providers),
    settings: Settings = Depends(get_settings),
) -> dict:
    if body.audio_base64 and not body.text:
        raise AtlasError(501, "speech_to_text_not_configured", "Audio input is not set up on this server yet. Send the text instead.")
    if not body.text:
        raise AtlasError(422, "invalid_input", "Invalid input: send either text or audio.")
    reply = run_chat(
        db=db,
        settings=settings,
        providers=providers,
        session_id=body.session_id,
        message=body.text,
        provider=None,
        model=None,
        use_memory="memory.read" in settings.granted_permissions(),
        agent_id=None,
    )
    out = ChatResponse(
        reply=reply.result.text,
        session_id=reply.session_id,
        provider=reply.result.provider,
        model=reply.result.model,
        system_prompt_version=reply.system_prompt_version,
        memory_used=reply.memory_used,
    )
    payload = out.model_dump()
    payload["audio_base64"] = None
    if body.speak_reply:
        payload["speech_note"] = "Spoken replies are not set up on this server yet."
    return payload


@vision_router.post("/vision", dependencies=[Depends(require_capability("vision"))])
def vision(body: VisionRequest) -> dict:
    try:
        raw = base64.b64decode(body.image_base64, validate=True)
    except (binascii.Error, ValueError):
        raise AtlasError(422, "invalid_input", "Invalid input: image is not valid base64.") from None
    if len(raw) > 4_000_000:
        raise AtlasError(422, "invalid_input", "Invalid input: image is larger than 4 MB.")
    raise AtlasError(501, "vision_not_configured", "Image understanding is not connected on this server yet.")


@gesture_router.post("/gesture", dependencies=[Depends(require_capability("gesture.control"))])
def gesture(body: GestureRequest) -> dict:
    raise AtlasError(501, "gesture_actuator_not_configured", "Gesture control is turned on, but no computer-control action is set up on this server.")
