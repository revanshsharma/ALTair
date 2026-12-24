from __future__ import annotations

from fastapi import APIRouter, Request
from sqlalchemy import text

from app.schemas.api import HealthOut

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthOut)
def health(request: Request) -> HealthOut:
    """No token needed. Reports only whether the server and database respond.
    Provider details need a token and come from GET /v1/settings."""
    from app import __version__

    db_state = "ok"
    try:
        with request.app.state.engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_state = "unavailable"
    status = "ok" if db_state == "ok" else "degraded"
    return HealthOut(status=status, version=__version__, database=db_state)
