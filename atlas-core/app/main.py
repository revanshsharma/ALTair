"""Application factory.

Run the server with:
    uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8080

The factory form means nothing connects to the database at import time, so
tests and tools can build the app with their own settings.
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api.router import api_router
from app.config import Settings, get_settings
from app.core.errors import install_error_handlers
from app.core.rate_limit import SlidingWindowLimiter
from app.database.session import init_db, make_engine, make_session_factory
from app.intelligence.provider_manager import ProviderManager


def create_app(settings: Settings | None = None, *, transport=None) -> FastAPI:
    """Build the API. `transport` lets tests replace the outgoing HTTP calls
    to model servers with a fake (httpx.MockTransport). Leave it None in production."""
    settings = settings or get_settings()

    app = FastAPI(
        title="Atlas Core",
        version=__version__,
        description="Independent backend for the Atlas personal assistant. All routes are under /v1.",
        redoc_url=None,
    )
    app.state.settings = settings

    engine = make_engine(settings.database_url)
    app.state.engine = engine
    app.state.session_factory = make_session_factory(engine)
    app.state.providers = ProviderManager(settings, transport=transport)
    app.state.limiter = SlidingWindowLimiter(settings.rate_limit_per_minute, 60.0)

    init_db(engine)
    install_error_handlers(app)

    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=False,
            allow_methods=["GET", "POST", "PUT", "DELETE"],
            allow_headers=["Authorization", "Content-Type"],
        )

    app.include_router(api_router)
    return app
