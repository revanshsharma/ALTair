from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import Settings
from app.core.permissions import require_capability
from app.core.prompts import SYSTEM_PROMPT_VERSION
from app.deps import get_db, get_providers, get_settings
from app.intelligence.provider_manager import ProviderManager
from app.models.db import AuditLog
from app.schemas.api import SettingsOut, SettingsUpdate

router = APIRouter(tags=["settings"])


def _snapshot(db: Session, providers: ProviderManager, settings: Settings) -> SettingsOut:
    name, model = providers.active(db)
    if not model:
        model = providers.get(name).default_model()
    return SettingsOut(
        active_provider=name,
        active_model=model,
        providers=[
            {"name": p.name, "kind": p.kind, "configured": p.configured, "detail": p.detail}
            for p in providers.status()
        ],
        permissions=sorted(settings.granted_permissions()),
        system_prompt_version=SYSTEM_PROMPT_VERSION,
        collect_training_candidates=settings.collect_training_candidates,
    )


@router.get("/settings", response_model=SettingsOut)
def get_current(
    db: Session = Depends(get_db),
    providers: ProviderManager = Depends(get_providers),
    settings: Settings = Depends(get_settings),
) -> SettingsOut:
    return _snapshot(db, providers, settings)


@router.put("/settings", response_model=SettingsOut, dependencies=[Depends(require_capability("settings.write"))])
def update(
    body: SettingsUpdate,
    db: Session = Depends(get_db),
    providers: ProviderManager = Depends(get_providers),
    settings: Settings = Depends(get_settings),
) -> SettingsOut:
    current_provider, current_model = providers.active(db)
    new_provider = body.active_provider or current_provider
    new_model = body.active_model if body.active_model is not None else (current_model if new_provider == current_provider else "")
    providers.set_active(db, new_provider, new_model)
    db.add(AuditLog(action="settings.update", detail=f"provider={new_provider}"))
    db.commit()
    return _snapshot(db, providers, settings)
