"""Registry of providers and the currently active choice.

The active provider and model are stored in the settings table, so a change
made through PUT /v1/settings survives a restart. Provider keys are never
returned by any method here.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.config import Settings
from app.intelligence.base import BaseProvider, ProviderInfo
from app.intelligence.claude import ClaudeProvider
from app.intelligence.custom import CustomAtlasProvider
from app.intelligence.local import OllamaProvider, OpenAICompatibleProvider
from app.models.db import Setting

ACTIVE_PROVIDER_KEY = "active_provider"
ACTIVE_MODEL_KEY = "active_model"


class ProviderManager:
    def __init__(self, settings: Settings, transport=None):
        self.settings = settings
        providers: list[BaseProvider] = [
            ClaudeProvider(settings, transport),
            OllamaProvider(settings, transport),
            OpenAICompatibleProvider(settings, transport),
            CustomAtlasProvider(settings, transport),
        ]
        self._providers: dict[str, BaseProvider] = {p.name: p for p in providers}

    @property
    def names(self) -> list[str]:
        return list(self._providers)

    def get(self, name: str) -> BaseProvider:
        from app.core.errors import AtlasError

        if name not in self._providers:
            raise AtlasError(422, "unknown_provider", f"Unknown provider. Choose one of: {', '.join(self.names)}.")
        return self._providers[name]

    def active(self, db: Session) -> tuple[str, str]:
        """Return (provider name, model) after applying stored choices over defaults."""
        stored_p = db.get(Setting, ACTIVE_PROVIDER_KEY)
        stored_m = db.get(Setting, ACTIVE_MODEL_KEY)
        name = stored_p.value if stored_p and stored_p.value else self.settings.default_provider
        if name not in self._providers:
            name = self.settings.default_provider
        model = stored_m.value if stored_m and stored_m.value else ""
        return name, model

    def set_active(self, db: Session, provider: str, model: str | None) -> None:
        self.get(provider)
        for key, value in ((ACTIVE_PROVIDER_KEY, provider), (ACTIVE_MODEL_KEY, model or "")):
            row = db.get(Setting, key)
            if row is None:
                db.add(Setting(key=key, value=value))
            else:
                row.value = value
        db.commit()

    def status(self) -> list[ProviderInfo]:
        return [p.info() for p in self._providers.values()]
