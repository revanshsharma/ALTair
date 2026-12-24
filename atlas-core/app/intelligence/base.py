"""Provider interface. Every model backend implements this, so the rest of the
app never depends on a specific vendor.

Providers receive a separate system prompt and a list of
{"role": "user" | "assistant", "content": str} messages.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field

import httpx


class ProviderError(Exception):
    """Base class. `public_message` is the only text that may reach a client."""

    status = 502
    code = "provider_error"
    public_message = "The model provider returned an error."

    def __init__(self, public_message: str | None = None):
        super().__init__(public_message or self.public_message)
        if public_message:
            self.public_message = public_message


class ProviderNotConfigured(ProviderError):
    status = 503
    code = "provider_not_configured"
    public_message = "This model provider is not set up yet."


class ProviderUnavailable(ProviderError):
    status = 502
    code = "provider_unavailable"
    public_message = "The model provider could not be reached. Check that it is running."


class ProviderNotImplemented(ProviderError):
    status = 501
    code = "provider_not_implemented"
    public_message = "This provider is a stub and has no model behind it yet."


@dataclass
class ChatResult:
    text: str
    provider: str
    model: str
    input_tokens: int | None = None
    output_tokens: int | None = None


@dataclass
class ProviderInfo:
    name: str
    kind: str  # external | local | custom
    configured: bool
    detail: str = ""
    extra: dict = field(default_factory=dict)


class BaseProvider(ABC):
    name: str = "base"
    kind: str = "external"

    def __init__(self, settings, transport: httpx.BaseTransport | None = None):
        self.settings = settings
        self._transport = transport

    def _client(self, base_url: str, headers: dict | None = None) -> httpx.Client:
        return httpx.Client(
            base_url=base_url,
            headers=headers or {},
            timeout=self.settings.provider_timeout_seconds,
            transport=self._transport,
        )

    @abstractmethod
    def is_configured(self) -> bool: ...

    @abstractmethod
    def default_model(self) -> str: ...

    @abstractmethod
    def chat(self, system: str, messages: list[dict], model: str | None = None) -> ChatResult: ...

    def list_models(self) -> list[str]:
        return []

    def info(self) -> ProviderInfo:
        return ProviderInfo(name=self.name, kind=self.kind, configured=self.is_configured())
