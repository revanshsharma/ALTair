"""
A.L.T.A.I.R — LLM Manager.

Unified entry point for all LLM operations.
Delegates to the active provider (Ollama, LM Studio, llama.cpp).
"""

import asyncio
from typing import Any, AsyncGenerator, Dict, List, Optional

from api.schemas.llm import LLMModel
from core.config import settings
from core.logger import get_logger
from LLM.memory_context import build_context
from LLM.providers.ollama_provider import OllamaProvider
from LLM.providers.lmstudio_provider import LMStudioProvider
from LLM.providers.llamacpp_provider import LlamaCppProvider

logger = get_logger(__name__)

_PROVIDERS = {
    "ollama": OllamaProvider,
    "lmstudio": LMStudioProvider,
    "llamacpp": LlamaCppProvider,
}


class LLMManager:
    """
    Manages the active LLM provider and model.

    Instantiates providers lazily and exposes a unified generate / stream API.
    """

    def __init__(self) -> None:
        self.active_provider: str = settings.DEFAULT_LLM_PROVIDER
        self.active_model: str = settings.DEFAULT_MODEL
        self._providers: Dict[str, Any] = {}
        self._lock = asyncio.Lock()

    def _get_provider(self, name: str):
        """Return (and lazily instantiate) a provider by name."""
        if name not in _PROVIDERS:
            raise ValueError(f"Unknown provider: '{name}'. Choose from: {list(_PROVIDERS)}")
        if name not in self._providers:
            self._providers[name] = _PROVIDERS[name]()
        return self._providers[name]

    @property
    def _active(self):
        return self._get_provider(self.active_provider)

    async def switch(self, provider: str, model: str) -> None:
        """Switch the active provider and model."""
        if provider not in _PROVIDERS:
            raise ValueError(f"Unknown provider: '{provider}'")
        async with self._lock:
            self.active_provider = provider
            self.active_model = model
        logger.info("LLM switched to %s / %s", provider, model)

    async def list_models(self) -> List[LLMModel]:
        """Aggregate available models from all configured providers."""
        models: List[LLMModel] = []
        for name, cls in _PROVIDERS.items():
            try:
                provider = self._get_provider(name)
                provider_models = await provider.list_models()
                models.extend(provider_models)
            except Exception as exc:
                logger.warning("Could not list models for %s: %s", name, exc)
        return models

    async def generate(
        self,
        prompt: str,
        *,
        system_prompt: Optional[str] = None,
        context: Optional[List[Dict]] = None,
        stream: bool = False,
    ) -> str:
        """Generate a completion and return the full response string."""
        messages = build_context(context or [], system_prompt)
        return await self._active.generate(
            prompt=prompt,
            model=self.active_model,
            system_prompt=None,
            context=messages,
        )

    async def stream(
        self,
        prompt: str,
        *,
        system_prompt: Optional[str] = None,
        context: Optional[List[Dict]] = None,
    ) -> AsyncGenerator[str, None]:
        """Stream a completion, yielding text chunks as they arrive."""
        messages = build_context(context or [], system_prompt)
        async for chunk in self._active.stream(
            prompt=prompt,
            model=self.active_model,
            system_prompt=None,
            context=messages,
        ):
            yield chunk
