"""Settings for atlas-core.

Every value can be set as an environment variable or in a .env file.
Secrets (API keys, the access token) are SecretStr so they are never printed
or returned by the API.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

KNOWN_PERMISSIONS = (
    "chat",
    "memory.read",
    "memory.write",
    "settings.write",
    "tools.execute",
    "voice",
    "vision",
    "gesture.control",
    "training.export",
)

# Granted by default. Tools, vision and gesture control must be granted on purpose.
DEFAULT_PERMISSIONS = "chat,memory.read,memory.write,settings.write"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "atlas-core"
    app_version: str = "0.1.0"
    environment: str = "development"

    # PostgreSQL is the default. For tests or a quick local trial use
    # DATABASE_URL=sqlite:///./atlas.db
    database_url: str = "postgresql+psycopg://atlas:atlas@localhost:5432/atlas"

    # Single access token for the API. Empty means protected routes answer 503.
    api_token: SecretStr = SecretStr("")
    cors_origins: list[str] = Field(default_factory=list)

    rate_limit_per_minute: int = 60
    max_message_chars: int = 8000
    max_memory_chars: int = 2000
    history_turns: int = 20
    context_char_budget: int = 12000

    default_provider: str = "ollama"
    default_model: str = "llama3"
    provider_timeout_seconds: float = 60.0

    # Claude (Anthropic API). Used only when a key and a model name are set.
    anthropic_api_key: SecretStr = SecretStr("")
    anthropic_model: str = ""
    anthropic_base_url: str = "https://api.anthropic.com"
    anthropic_version: str = "2023-06-01"

    # Ollama (local).
    ollama_base_url: str = "http://127.0.0.1:11434"

    # Any OpenAI-compatible server: LM Studio, llama.cpp server, vLLM, and others.
    openai_compat_base_url: str = ""
    openai_compat_api_key: SecretStr = SecretStr("")
    openai_compat_model: str = ""

    # Custom Atlas model endpoint. Stub only: no trained model exists yet.
    custom_model_base_url: str = ""

    permissions: str = DEFAULT_PERMISSIONS
    collect_training_candidates: bool = False
    training_export_dir: str = "data/exports"

    def granted_permissions(self) -> set[str]:
        items = {p.strip() for p in self.permissions.split(",") if p.strip()}
        return items & set(KNOWN_PERMISSIONS)


@lru_cache
def get_settings() -> Settings:
    return Settings()
