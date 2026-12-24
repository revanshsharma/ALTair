"""Chat request / response schemas."""

from typing import List, Optional

from pydantic import BaseModel, Field


class Message(BaseModel):
    role: str = Field(..., description="'user' | 'assistant' | 'system'")
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=8192)
    session_id: Optional[str] = None
    stream: bool = False
    include_memory: bool = True
    system_prompt: Optional[str] = None


class ChatResponse(BaseModel):
    reply: str
    session_id: str
    model: str
    provider: str
    tokens_used: Optional[int] = None
