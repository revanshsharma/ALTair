"""Custom Atlas model provider. STUB ONLY.

No Atlas model has been trained yet. This class reserves the slot, the
configuration and the interface for a future self-hosted Atlas model. It never
returns a made-up answer: chat() always raises ProviderNotImplemented.
"""

from __future__ import annotations

from app.intelligence.base import BaseProvider, ChatResult, ProviderNotImplemented


class CustomAtlasProvider(BaseProvider):
    name = "atlas_custom"
    kind = "custom"

    def is_configured(self) -> bool:
        # Configured in name only: an endpoint address can be set, but the
        # provider still refuses to answer until a real model is wired in.
        return False

    def default_model(self) -> str:
        return ""

    def chat(self, system: str, messages: list[dict], model: str | None = None) -> ChatResult:
        raise ProviderNotImplemented(
            "The Atlas model is not trained yet. Choose another provider for now."
        )
