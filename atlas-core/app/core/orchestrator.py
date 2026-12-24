"""Chat flow: pick a provider, build context, call the model, store the turn.

The frontend and other clients only see this layer. They never call a model
provider directly, and they never receive provider keys.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.config import Settings
from app.core import context
from app.core.prompts import BASE_SYSTEM_PROMPT, SYSTEM_PROMPT_VERSION
from app.intelligence.base import ChatResult
from app.intelligence.provider_manager import ProviderManager
from app.memory.manager import MemoryManager
from app.models.db import Agent, AuditLog, TrainingCandidate


@dataclass
class ChatReply:
    result: ChatResult
    session_id: str
    system_prompt_version: str
    memory_used: int


def _audit(db: Session, action: str, detail: str) -> None:
    db.add(AuditLog(action=action, detail=detail[:300]))
    db.commit()


def run_chat(
    *,
    db: Session,
    settings: Settings,
    providers: ProviderManager,
    session_id: str,
    message: str,
    provider: str | None,
    model: str | None,
    use_memory: bool,
    agent_id: str | None,
) -> ChatReply:
    from app.core.errors import AtlasError

    memory = MemoryManager(db)

    agent_prompt = ""
    if agent_id:
        agent = db.get(Agent, agent_id)
        if agent is None or not agent.enabled:
            raise AtlasError(404, "agent_not_found", "That agent does not exist or is turned off.")
        agent_prompt = agent.system_prompt
        provider = provider or agent.provider
        model = model or agent.model

    stored_provider, stored_model = providers.active(db)
    name = provider or stored_provider
    chosen = providers.get(name)
    # A stored model name only applies to the provider it was chosen for.
    same_as_stored = name == stored_provider
    use_model = model or (stored_model if same_as_stored else "") or chosen.default_model()

    memories = memory.for_prompt(message) if use_memory else []
    history = memory.history(session_id, settings.history_turns)
    system = context.build_system(BASE_SYSTEM_PROMPT, memories, agent_prompt)
    messages = context.build_messages(
        history,
        message,
        turns=settings.history_turns,
        char_budget=settings.context_char_budget,
    )

    result = chosen.chat(system, messages, use_model or None)

    memory.remember_exchange(session_id=session_id, role="user", content=message, provider=None, model=None)
    memory.remember_exchange(session_id=session_id, role="assistant", content=result.text, provider=result.provider, model=result.model)

    if settings.collect_training_candidates:
        db.add(
            TrainingCandidate(
                session_id=session_id,
                prompt=message,
                response=result.text,
                provider=result.provider,
                system_prompt_version=SYSTEM_PROMPT_VERSION,
            )
        )
    _audit(db, "chat", f"provider={result.provider}")
    db.commit()

    return ChatReply(
        result=result,
        session_id=session_id,
        system_prompt_version=SYSTEM_PROMPT_VERSION,
        memory_used=len(memories),
    )
