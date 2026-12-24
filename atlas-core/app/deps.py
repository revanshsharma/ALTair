"""Shared FastAPI dependencies."""

from __future__ import annotations

from collections.abc import Iterator

from fastapi import Request
from sqlalchemy.orm import Session

from app.config import Settings
from app.intelligence.provider_manager import ProviderManager


def get_db(request: Request) -> Iterator[Session]:
    db = request.app.state.session_factory()
    try:
        yield db
    finally:
        db.close()


def get_providers(request: Request) -> ProviderManager:
    return request.app.state.providers


def get_settings(request: Request) -> Settings:
    return request.app.state.settings
