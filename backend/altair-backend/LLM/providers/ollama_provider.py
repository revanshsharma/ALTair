"""
A.L.T.A.I.R — Ollama LLM Provider.

Communicates with a local Ollama instance via its HTTP API.
Supports standard and streaming completions.
"""

import json
from typing import Any, AsyncGenerator, Dict, List, Optional

import httpx

from api.schemas.llm import LLMModel
from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)


class OllamaProvider:
    """Ollama local inference provider."""

    def __init__(self) -> None:
        self.base_url = settings.OLLAMA_BASE_URL
        self._client = httpx.AsyncClient(base_url=self.base_url, timeout=settings.LLM_TIMEOUT)

    def _build_messages(
        self,
        prompt: str,
        system_prompt: Optional[str],
        context: List[Dict],
    ) -> List[Dict[str, str]]:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        for entry in context:
            messages.append(entry)
        messages.append({"role": "user", "content": prompt})
        return messages

    async def list_models(self) -> List[LLMModel]:
        """Return models available in this Ollama instance."""
        try:
            resp = await self._client.get("/api/tags")
            resp.raise_for_status()
            data = resp.json()
            return [
                LLMModel(
                    id=m["name"],
                    name=m["name"],
                    provider="ollama",
                    size=str(m.get("size", "")),
                )
                for m in data.get("models", [])
            ]
        except Exception as exc:
            logger.warning("Ollama list_models failed: %s", exc)
            return []

    async def generate(
        self,
        prompt: str,
        model: str,
        system_prompt: Optional[str] = None,
        context: Optional[List[Dict]] = None,
    ) -> str:
        """Send a chat completion request and return the full response."""
        messages = self._build_messages(prompt, system_prompt, context or [])
        payload = {"model": model, "messages": messages, "stream": False}
        try:
            resp = await self._client.post("/api/chat", json=payload)
            resp.raise_for_status()
            data = resp.json()
            return data["message"]["content"]
        except httpx.HTTPStatusError as exc:
            logger.error("Ollama HTTP error: %s", exc)
            raise
        except Exception as exc:
            logger.error("Ollama generate error: %s", exc)
            raise

    async def stream(
        self,
        prompt: str,
        model: str,
        system_prompt: Optional[str] = None,
        context: Optional[List[Dict]] = None,
    ) -> AsyncGenerator[str, None]:
        """Stream a chat completion, yielding text chunks."""
        messages = self._build_messages(prompt, system_prompt, context or [])
        payload = {"model": model, "messages": messages, "stream": True}
        async with self._client.stream("POST", "/api/chat", json=payload) as resp:
            resp.raise_for_status()
            async for line in resp.aiter_lines():
                if not line:
                    continue
                try:
                    data = json.loads(line)
                    chunk = data.get("message", {}).get("content", "")
                    if chunk:
                        yield chunk
                    if data.get("done"):
                        break
                except json.JSONDecodeError:
                    continue
