"""
A.L.T.A.I.R — Adaptive Learning Tactical Artificial Intelligence & Response
FastAPI main application entry point.
"""

import asyncio
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.middleware.logging_middleware import LoggingMiddleware
from api.middleware.security_middleware import SecurityMiddleware
from api.routes import chat, gesture, llm, memory, osint, system, voice
from api.websocket import gesture_ws, status_ws
from core.config import settings
from core.logger import get_logger
from core.state_manager import state_manager

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler — startup and shutdown logic."""
    logger.info("A.L.T.A.I.R system initializing...")
    await state_manager.initialize()
    logger.info("A.L.T.A.I.R online.")
    yield
    logger.info("A.L.T.A.I.R shutting down...")
    await state_manager.shutdown()
    logger.info("A.L.T.A.I.R offline.")


app = FastAPI(
    title="A.L.T.A.I.R",
    description="Adaptive Learning Tactical Artificial Intelligence & Response",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# --- Middleware ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(LoggingMiddleware)
app.add_middleware(SecurityMiddleware)

# --- HTTP Routes ---
app.include_router(chat.router, prefix="/chat", tags=["Chat"])
app.include_router(voice.router, prefix="/voice", tags=["Voice"])
app.include_router(gesture.router, prefix="/gesture", tags=["Gesture"])
app.include_router(system.router, prefix="/system", tags=["System"])
app.include_router(memory.router, prefix="/memory", tags=["Memory"])
app.include_router(llm.router, prefix="/llm", tags=["LLM"])
app.include_router(osint.router, prefix="/osint", tags=["OSINT"])

# --- WebSocket Routes ---
app.include_router(status_ws.router, tags=["WebSocket"])
app.include_router(gesture_ws.router, tags=["WebSocket"])


@app.get("/", tags=["Health"])
async def root():
    """Root health check."""
    return {
        "system": "A.L.T.A.I.R",
        "status": "online",
        "version": "1.0.0",
    }


if __name__ == "__main__":
    uvicorn.run(
        "api.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level=settings.LOG_LEVEL.lower(),
    )
