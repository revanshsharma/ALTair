from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import Settings
from app.core.orchestrator import run_chat
from app.core.permissions import require_capability
from app.deps import get_db, get_providers, get_settings
from app.intelligence.provider_manager import ProviderManager
from app.schemas.api import ChatRequest, ChatResponse

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse, dependencies=[Depends(require_capability("chat"))])
def chat(
    body: ChatRequest,
    db: Session = Depends(get_db),
    providers: ProviderManager = Depends(get_providers),
    settings: Settings = Depends(get_settings),
) -> ChatResponse:
    reply = run_chat(
        db=db,
        settings=settings,
        providers=providers,
        session_id=body.session_id,
        message=body.message,
        provider=body.provider,
        model=body.model,
        use_memory=body.use_memory and "memory.read" in settings.granted_permissions(),
        agent_id=body.agent_id,
    )
    r = reply.result
    return ChatResponse(
        reply=r.text,
        session_id=reply.session_id,
        provider=r.provider,
        model=r.model,
        system_prompt_version=reply.system_prompt_version,
        memory_used=reply.memory_used,
        input_tokens=r.input_tokens,
        output_tokens=r.output_tokens,
    )
