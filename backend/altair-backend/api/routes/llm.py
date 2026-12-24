"""
LLM management routes.

GET  /llm/models    — List available models from all providers.
POST /llm/switch    — Switch the active provider and model.
POST /llm/generate  — Direct (non-chat) generation endpoint.
"""

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from api.dependencies.common import get_llm_manager
from api.schemas.llm import LLMGenerateRequest, LLMModelsResponse, LLMSwitchRequest, LLMSwitchResponse
from core.logger import get_logger
from LLM.llm_manager import LLMManager

logger = get_logger(__name__)
router = APIRouter()


@router.get("/models", response_model=LLMModelsResponse)
async def list_models(
    llm: LLMManager = Depends(get_llm_manager),
) -> LLMModelsResponse:
    """Return all models available across all configured providers."""
    models = await llm.list_models()
    return LLMModelsResponse(
        models=models,
        active_provider=llm.active_provider,
        active_model=llm.active_model,
    )


@router.post("/switch", response_model=LLMSwitchResponse)
async def switch_model(
    request: LLMSwitchRequest,
    llm: LLMManager = Depends(get_llm_manager),
) -> LLMSwitchResponse:
    """Switch the active LLM provider and model."""
    try:
        await llm.switch(provider=request.provider, model=request.model)
        return LLMSwitchResponse(
            success=True,
            provider=request.provider,
            model=request.model,
            message=f"Switched to {request.provider}/{request.model}",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.error("LLM switch error: %s", exc)
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/generate", response_model=None)
async def generate(
    request: LLMGenerateRequest,
    llm: LLMManager = Depends(get_llm_manager),
) -> StreamingResponse | dict:
    """
    Raw generation endpoint — no memory, no chat history.
    Supports streaming via `stream: true`.
    """
    if request.stream:
        async def gen():
            async for chunk in llm.stream(
                prompt=request.prompt,
                system_prompt=request.system_prompt,
                context=request.context or [],
            ):
                yield f"data: {chunk}\n\n"
            yield "data: [DONE]\n\n"

        return StreamingResponse(gen(), media_type="text/event-stream")

    try:
        reply = await llm.generate(
            prompt=request.prompt,
            system_prompt=request.system_prompt,
            context=request.context or [],
        )
        return {"reply": reply, "provider": llm.active_provider, "model": llm.active_model}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
