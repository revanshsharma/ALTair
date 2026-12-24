"""LLM system request / response schemas."""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class LLMModel(BaseModel):
    id: str
    name: str
    provider: str
    size: Optional[str] = None
    context_length: Optional[int] = None
    available: bool = True


class LLMModelsResponse(BaseModel):
    models: List[LLMModel]
    active_provider: str
    active_model: str


class LLMSwitchRequest(BaseModel):
    provider: str = Field(..., description="'ollama' | 'lmstudio' | 'llamacpp'")
    model: str


class LLMSwitchResponse(BaseModel):
    success: bool
    provider: str
    model: str
    message: str


class LLMGenerateRequest(BaseModel):
    prompt: str = Field(..., min_length=1)
    system_prompt: Optional[str] = None
    stream: bool = False
    max_tokens: int = Field(1024, ge=1, le=8192)
    temperature: float = Field(0.7, ge=0.0, le=2.0)
    context: Optional[List[Dict[str, Any]]] = None
