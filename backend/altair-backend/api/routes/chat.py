"""
POST /chat — Main chat interface for A.L.T.A.I.R.
Supports standard and streaming LLM responses with memory context.
"""

import uuid
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from api.dependencies.common import get_llm_manager, get_memory_manager
from api.schemas.chat import ChatRequest, ChatResponse
from core.logger import get_logger
from LLM.llm_manager import LLMManager
from Memory.memory_manager import MemoryManager

logger = get_logger(__name__)
router = APIRouter()


@router.post("", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    llm: LLMManager = Depends(get_llm_manager),
    memory: MemoryManager = Depends(get_memory_manager),
) -> ChatResponse:
    """
    Send a message to A.L.T.A.I.R and receive a response.

    Injects conversation history from memory when `include_memory` is True.
    """
    session_id = request.session_id or str(uuid.uuid4())

    context = []
    if request.include_memory:
        context = await memory.get_context(session_id)

    try:
        reply = await llm.generate(
            prompt=request.message,
            system_prompt=request.system_prompt,
            context=context,
            stream=False,
        )
    except Exception as exc:
        logger.error("Chat generation failed: %s", exc)
        raise HTTPException(status_code=503, detail=f"LLM error: {exc}") from exc

    await memory.store_exchange(session_id, request.message, reply)

    return ChatResponse(
        reply=reply,
        session_id=session_id,
        model=llm.active_model,
        provider=llm.active_provider,
    )


@router.post("/stream")
async def chat_stream(
    request: ChatRequest,
    llm: LLMManager = Depends(get_llm_manager),
    memory: MemoryManager = Depends(get_memory_manager),
) -> StreamingResponse:
    """
    Stream a chat response as server-sent events (text/event-stream).
    """
    session_id = request.session_id or str(uuid.uuid4())
    context = []
    if request.include_memory:
        context = await memory.get_context(session_id)

    async def event_generator() -> AsyncGenerator[str, None]:
        full_reply = []
        async for chunk in llm.stream(
            prompt=request.message,
            system_prompt=request.system_prompt,
            context=context,
        ):
            full_reply.append(chunk)
            yield f"data: {chunk}\n\n"

        combined = "".join(full_reply)
        await memory.store_exchange(session_id, request.message, combined)
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
