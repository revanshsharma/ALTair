"""Claude through the Anthropic Messages API.

This is an external provider. It is only used when ANTHROPIC_API_KEY and
ANTHROPIC_MODEL are set. Connecting Claude does not train Atlas: it answers
requests, and the Atlas model is separate.

No fake answers: without a key, or when the API fails, the call raises an error.
"""

from __future__ import annotations

import httpx

from app.intelligence.base import BaseProvider, ChatResult, ProviderNotConfigured, ProviderUnavailable


class ClaudeProvider(BaseProvider):
    name = "claude"
    kind = "external"

    def _key(self) -> str:
        return self.settings.anthropic_api_key.get_secret_value()

    def is_configured(self) -> bool:
        return bool(self._key()) and bool(self.settings.anthropic_model)

    def default_model(self) -> str:
        return self.settings.anthropic_model

    def _headers(self) -> dict:
        return {
            "x-api-key": self._key(),
            "anthropic-version": self.settings.anthropic_version,
            "content-type": "application/json",
        }

    def chat(self, system: str, messages: list[dict], model: str | None = None) -> ChatResult:
        if not self._key():
            raise ProviderNotConfigured("Claude is not set up: the API key is missing on the server.")
        use_model = model or self.settings.anthropic_model
        if not use_model:
            raise ProviderNotConfigured("Claude is not set up: no model name is set on the server.")

        body = {
            "model": use_model,
            "max_tokens": 1024,
            "system": system,
            "messages": messages,
        }
        try:
            with self._client(self.settings.anthropic_base_url, self._headers()) as client:
                resp = client.post("/v1/messages", json=body)
        except httpx.HTTPError:
            raise ProviderUnavailable() from None

        if resp.status_code != 200:
            raise ProviderUnavailable("Claude did not accept the request. Check the server key and model name.")

        data = resp.json()
        text = "".join(block.get("text", "") for block in data.get("content", []) if block.get("type") == "text")
        usage = data.get("usage", {})
        return ChatResult(
            text=text,
            provider=self.name,
            model=use_model,
            input_tokens=usage.get("input_tokens"),
            output_tokens=usage.get("output_tokens"),
        )
