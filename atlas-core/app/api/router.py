"""Mounts all routes under /v1. Every route except health needs a token and passes the rate limit."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.routes import agents, chat, health, media, memory, settings, tools
from app.core.rate_limit import rate_limit
from app.core.security import require_token

api_router = APIRouter(prefix="/v1")
api_router.include_router(health.router)

protected = APIRouter(dependencies=[Depends(require_token), Depends(rate_limit)])
protected.include_router(chat.router)
protected.include_router(memory.router)
protected.include_router(agents.router)
protected.include_router(tools.router)
protected.include_router(media.voice_router)
protected.include_router(media.vision_router)
protected.include_router(media.gesture_router)
protected.include_router(settings.router)
api_router.include_router(protected)
