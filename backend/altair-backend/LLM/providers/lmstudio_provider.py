"""
A.L.T.A.I.R — LM Studio Provider.

LM Studio exposes an OpenAI-compatible API, so we use the /v1/chat/completions endpoint.
"""

import json
from typing import AsyncGenerator, Dict, List, Optional

import httpx

from api.schemas.llm import LLMModel
from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)


class LMStudioProvider:
    """LM Studio local inference provider (OpenAI-compatible)."""

    def __init__(self) -> None:
        self.base_url = settings.LMSTUDIO_BASE_URL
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
        messages.extend(context)
        messages.append({"role": "user", "content": prompt})
        return messages

    async def list_models(self) -> List[LLMModel]:
        """Return models loaded in LM Studio."""
        try:
            resp = await self._client.get("/v1/models")
            resp.raise_for_status()
            data = resp.json()
            return [
                LLMModel(id=m["id"], name=m["id"], provider="lmstudio")
                for m in data.get("data", [])
            ]
        except Exception as exc:
            logger.warning("LM Studio list_models failed: %s", exc)
            return []

    async def generate(
        self,
        prompt: str,
        model: str,
        system_prompt: Optional[str] = None,
        context: Optional[List[Dict]] = None,
    ) -> str:
        messages = self._build_messages(prompt, system_prompt, context or [])
        payload = {"model": model, "messages": messages, "stream": False}
        try:
            resp = await self._client.post("/v1/chat/completions", json=payload)
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]
        except Exception as exc:
            logger.error("LM Studio generate error: %s", exc)
            raise

    async def stream(
        self,
        prompt: str,
        model: str,
        system_prompt: Optional[str] = None,
        context: Optional[List[Dict]] = None,
    ) -> AsyncGenerator[str, None]:
        messages = self._build_messages(prompt, system_prompt, context or [])
        payload = {"model": model, "messages": messages, "stream": True}
        async with self._client.stream("POST", "/v1/chat/completions", json=payload) as resp:
            resp.raise_for_status()
            async for line in resp.aiter_lines():
                if not line or not line.startswith("data: "):
                    continue
                raw = line[6:]
                if raw.strip() == "[DONE]":
                    break
                try:
                    data = json.loads(raw)
                    delta = data["choices"][0].get("delta", {})
                    chunk = delta.get("content", "")
                    if chunk:
                        yield chunk
                except json.JSONDecodeError:
                    continue
