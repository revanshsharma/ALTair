"""Request and response models. Input limits are enforced here, before any work starts."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SESSION_RE = re.compile(r"^[A-Za-z0-9_.\-]{1,64}$")
TOOL_NAME_RE = re.compile(r"^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$")
PROVIDER_NAMES = Literal["claude", "ollama", "openai_compatible", "atlas_custom"]


def _check_session(value: str) -> str:
    if not SESSION_RE.match(value):
        raise ValueError("session_id may use letters, digits, dot, dash and underscore (max 64)")
    return value


# ---- chat ----
class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    message: str = Field(min_length=1, max_length=8000)
    session_id: str = Field(default="default")
    provider: PROVIDER_NAMES | None = None
    model: str | None = Field(default=None, max_length=128)
    use_memory: bool = True
    agent_id: str | None = Field(default=None, max_length=36)

    @field_validator("session_id")
    @classmethod
    def _sid(cls, v: str) -> str:
        return _check_session(v)


class ChatResponse(BaseModel):
    reply: str
    session_id: str
    provider: str
    model: str
    system_prompt_version: str
    memory_used: int
    input_tokens: int | None = None
    output_tokens: int | None = None


# ---- memory ----
MemoryKind = Literal["preference", "fact", "note"]


class MemoryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: MemoryKind = "note"
    content: str = Field(min_length=1, max_length=2000)
    session_id: str | None = None
    tags: list[str] = Field(default_factory=list, max_length=10)
    sensitive: bool = False

    @field_validator("tags")
    @classmethod
    def _tags(cls, v: list[str]) -> list[str]:
        for t in v:
            if len(t) > 32:
                raise ValueError("each tag must be 32 characters or fewer")
        return [t.strip().lower() for t in v if t.strip()]


class MemoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    content: str | None = Field(default=None, min_length=1, max_length=2000)
    tags: list[str] | None = Field(default=None, max_length=10)
    sensitive: bool | None = None


class MemoryOut(BaseModel):
    id: str
    kind: str
    content: str
    session_id: str | None
    tags: list[str]
    sensitive: bool
    created_at: datetime
    updated_at: datetime


# ---- agents ----
class AgentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=64)
    description: str = Field(default="", max_length=300)
    system_prompt: str = Field(default="", max_length=4000)
    provider: PROVIDER_NAMES | None = None
    model: str | None = Field(default=None, max_length=128)
    enabled: bool = True


class AgentOut(BaseModel):
    id: str
    name: str
    description: str
    system_prompt: str
    provider: str | None
    model: str | None
    enabled: bool
    created_at: datetime


# ---- tools ----
class ToolExecute(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tool: str = Field(min_length=1, max_length=64)
    arguments: dict[str, Any] = Field(default_factory=dict)

    @field_validator("tool")
    @classmethod
    def _name(cls, v: str) -> str:
        if not TOOL_NAME_RE.match(v):
            raise ValueError("tool name has an invalid format")
        return v

    @field_validator("arguments")
    @classmethod
    def _args(cls, v: dict) -> dict:
        if len(str(v)) > 4000:
            raise ValueError("arguments are too large")
        return v


# ---- voice, vision, gesture ----
class VoiceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str | None = Field(default=None, min_length=1, max_length=8000)
    audio_base64: str | None = Field(default=None, max_length=8_000_000)
    session_id: str = "default"
    speak_reply: bool = False

    @field_validator("session_id")
    @classmethod
    def _sid(cls, v: str) -> str:
        return _check_session(v)


class VisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    image_base64: str = Field(min_length=4, max_length=6_000_000)
    question: str = Field(default="", max_length=1000)


GestureName = Literal["pinch_click", "two_finger_scroll", "fist_pause", "open_palm", "none"]


class GestureRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    gesture: GestureName
    confidence: float = Field(ge=0.0, le=1.0)
    x: float | None = Field(default=None, ge=0.0, le=1.0)
    y: float | None = Field(default=None, ge=0.0, le=1.0)


# ---- settings ----
class SettingsOut(BaseModel):
    active_provider: str
    active_model: str
    providers: list[dict]
    permissions: list[str]
    system_prompt_version: str
    collect_training_candidates: bool


class SettingsUpdate(BaseModel):
    """Only the active provider and model can be changed through the API.
    Permissions and keys are set on the server (environment), not over HTTP."""

    model_config = ConfigDict(extra="forbid")
    active_provider: PROVIDER_NAMES | None = None
    active_model: str | None = Field(default=None, max_length=128)


# ---- health ----
class HealthOut(BaseModel):
    status: str
    version: str
    database: str
