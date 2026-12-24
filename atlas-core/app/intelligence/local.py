"""Local model servers: Ollama (native API) and any OpenAI-compatible server
(LM Studio, llama.cpp server, vLLM and similar)."""

from __future__ import annotations

import httpx

from app.intelligence.base import BaseProvider, ChatResult, ProviderNotConfigured, ProviderUnavailable


class OllamaProvider(BaseProvider):
    name = "ollama"
    kind = "local"

    def is_configured(self) -> bool:
        return bool(self.settings.ollama_base_url)

    def default_model(self) -> str:
        return self.settings.default_model

    def chat(self, system: str, messages: list[dict], model: str | None = None) -> ChatResult:
        use_model = model or self.default_model()
        body = {
            "model": use_model,
            "stream": False,
            "messages": [{"role": "system", "content": system}, *messages],
        }
        try:
            with self._client(self.settings.ollama_base_url) as client:
                resp = client.post("/api/chat", json=body)
        except httpx.HTTPError:
            raise ProviderUnavailable("Ollama is not running at the configured address.") from None
        if resp.status_code != 200:
            raise ProviderUnavailable("Ollama did not accept the request. Check the model name is pulled.")
        data = resp.json()
        return ChatResult(
            text=data.get("message", {}).get("content", ""),
            provider=self.name,
            model=use_model,
            input_tokens=data.get("prompt_eval_count"),
            output_tokens=data.get("eval_count"),
        )

    def list_models(self) -> list[str]:
        try:
            with self._client(self.settings.ollama_base_url) as client:
                resp = client.get("/api/tags")
        except httpx.HTTPError:
            raise ProviderUnavailable("Ollama is not running at the configured address.") from None
        if resp.status_code != 200:
            raise ProviderUnavailable("Ollama returned an error when listing models.")
        return [m.get("name", "") for m in resp.json().get("models", []) if m.get("name")]


class OpenAICompatibleProvider(BaseProvider):
    name = "openai_compatible"
    kind = "local"

    def _key(self) -> str:
        return self.settings.openai_compat_api_key.get_secret_value()

    def is_configured(self) -> bool:
        return bool(self.settings.openai_compat_base_url)

    def default_model(self) -> str:
        return self.settings.openai_compat_model

    def _headers(self) -> dict:
        return {"Authorization": f"Bearer {self._key()}"} if self._key() else {}

    def chat(self, system: str, messages: list[dict], model: str | None = None) -> ChatResult:
        base = self.settings.openai_compat_base_url
        if not base:
            raise ProviderNotConfigured("The OpenAI-compatible server address is not set on the server.")
        use_model = model or self.default_model()
        if not use_model:
            raise ProviderNotConfigured("No model name is set for the OpenAI-compatible server.")
        body = {
            "model": use_model,
            "stream": False,
            "messages": [{"role": "system", "content": system}, *messages],
        }
        try:
            with self._client(base, self._headers()) as client:
                resp = client.post("/chat/completions", json=body)
        except httpx.HTTPError:
            raise ProviderUnavailable("The model server is not reachable at the configured address.") from None
        if resp.status_code != 200:
            raise ProviderUnavailable("The model server did not accept the request.")
        data = resp.json()
        try:
            text = data["choices"][0]["message"]["content"] or ""
        except (KeyError, IndexError, TypeError):
            raise ProviderUnavailable("The model server sent an unexpected reply.") from None
        usage = data.get("usage", {})
        return ChatResult(
            text=text,
            provider=self.name,
            model=use_model,
            input_tokens=usage.get("prompt_tokens"),
            output_tokens=usage.get("completion_tokens"),
        )

    def list_models(self) -> list[str]:
        base = self.settings.openai_compat_base_url
        if not base:
            return []
        try:
            with self._client(base, self._headers()) as client:
                resp = client.get("/models")
        except httpx.HTTPError:
            raise ProviderUnavailable("The model server is not reachable at the configured address.") from None
        if resp.status_code != 200:
            raise ProviderUnavailable("The model server returned an error when listing models.")
        return [m.get("id", "") for m in resp.json().get("data", []) if m.get("id")]
