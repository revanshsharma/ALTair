"""
A.L.T.A.I.R — Core configuration module.
All environment and runtime settings are centralised here.
"""

from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application-wide settings. Override via .env or environment variables."""

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / "data" / "configs" / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- Server ---
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"

    # --- Security ---
    ALLOWED_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    SECRET_KEY: str = "altair-dev-secret-change-in-production"
    LOCALHOST_ONLY: bool = True

    # --- Database ---
    SQLITE_PATH: str = str(BASE_DIR / "data" / "memory" / "altair.db")

    # --- LLM ---
    DEFAULT_LLM_PROVIDER: str = "ollama"
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    LMSTUDIO_BASE_URL: str = "http://127.0.0.1:1234"
    LLAMACPP_BASE_URL: str = "http://127.0.0.1:8080"
    DEFAULT_MODEL: str = "llama3"
    LLM_TIMEOUT: int = 120

    # --- Voice ---
    WAKE_WORD: str = "altair"
    VOICE_SAMPLE_RATE: int = 16000
    VOICE_LANGUAGE: str = "en-US"

    # --- Vision ---
    CAMERA_INDEX: int = 0
    GESTURE_CONFIDENCE: float = 0.75

    # --- Rate Limiting ---
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW: int = 60

    # --- Telemetry ---
    TELEMETRY_INTERVAL: float = 2.0


settings = Settings()
