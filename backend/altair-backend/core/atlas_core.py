"""
A.L.T.A.I.R — Atlas Core.

The central orchestrator for all A.L.T.A.I.R subsystems.
Bootstraps, wires together, and exposes the main interface
for programmatic control of the system.

This file extends and is backward-compatible with the original atlas_core.py.
"""

import asyncio
from typing import Any, Dict, Optional

from core.config import settings
from core.logger import get_logger
from core.state_manager import state_manager, SubsystemStatus
from core.tool_router import tool_router
from LLM.llm_manager import LLMManager
from Memory.memory_manager import MemoryManager

logger = get_logger(__name__)


class AtlasCore:
    """
    Top-level A.L.T.A.I.R system controller.

    Manages the lifecycle and cross-subsystem communication
    for all A.L.T.A.I.R modules.
    """

    def __init__(self) -> None:
        self._llm: Optional[LLMManager] = None
        self._memory: Optional[MemoryManager] = None
        self._ready = False

    async def startup(self) -> None:
        """
        Initialise all subsystems in dependency order.

        Called automatically via FastAPI lifespan; can also be called
        programmatically for scripted use.
        """
        logger.info("=" * 60)
        logger.info("  A.L.T.A.I.R  —  System Startup")
        logger.info("=" * 60)

        # Memory first (other subsystems depend on it)
        await state_manager.update(memory=SubsystemStatus.INITIALIZING)
        self._memory = MemoryManager()
        await state_manager.update(memory=SubsystemStatus.ONLINE)
        logger.info("  [✓] Memory subsystem online")

        # LLM
        await state_manager.update(llm=SubsystemStatus.INITIALIZING)
        self._llm = LLMManager()
        await state_manager.update(
            llm=SubsystemStatus.ONLINE,
            active_llm_provider=settings.DEFAULT_LLM_PROVIDER,
            active_llm_model=settings.DEFAULT_MODEL,
        )
        logger.info("  [✓] LLM subsystem online (%s / %s)", settings.DEFAULT_LLM_PROVIDER, settings.DEFAULT_MODEL)

        # Register built-in tools
        self._register_tools()
        logger.info("  [✓] Tool router configured")

        self._ready = True
        logger.info("=" * 60)
        logger.info("  A.L.T.A.I.R online. Serving on %s:%d", settings.HOST, settings.PORT)
        logger.info("=" * 60)

    async def shutdown(self) -> None:
        """Graceful shutdown of all subsystems."""
        self._ready = False
        logger.info("A.L.T.A.I.R shutting down...")

    async def process(self, text: str, session_id: Optional[str] = None) -> str:
        """
        Process a text command through the full pipeline:
        intent classification → tool dispatch or LLM response → reply.
        """
        if not self._ready:
            return "A.L.T.A.I.R is not fully initialised yet."

        from LLM.prompt_router import classify_intent, Intent, extract_app_name, extract_url

        intent = classify_intent(text)
        logger.info("Processing: intent=%s | input='%s'", intent, text[:80])

        try:
            if intent == Intent.OPEN_APP:
                app = extract_app_name(text) or text
                return await tool_router.invoke("system.open_app", app_name=app)
            elif intent == Intent.OPEN_URL:
                url = extract_url(text) or text
                return await tool_router.invoke("system.open_url", url=url)
            elif intent == Intent.SYSTEM_STATUS:
                return await tool_router.invoke("system.status")
            else:
                # Default: forward to LLM
                context = []
                if session_id and self._memory:
                    context = await self._memory.get_context(session_id)
                reply = await self._llm.generate(prompt=text, context=context)
                if session_id and self._memory:
                    await self._memory.store_exchange(session_id, text, reply)
                return reply
        except Exception as exc:
            logger.error("Processing error: %s", exc)
            return f"Error processing request: {exc}"

    def _register_tools(self) -> None:
        """Register all available tools with the tool router."""
        from tools.app_launcher import AppLauncher
        from tools.system_tools import SystemTools
        from tools.clipboard_tools import ClipboardTools

        launcher = AppLauncher()
        system = SystemTools()

        tool_router.register("system.open_app", launcher.open_app, description="Open an application")
        tool_router.register("system.open_url", launcher.open_url, description="Open a URL in the browser")
        tool_router.register("system.clipboard_read", ClipboardTools.read, description="Read clipboard")
        tool_router.register("system.clipboard_write", ClipboardTools.write, description="Write to clipboard")

        async def get_status_str() -> str:
            s = await system.get_status()
            return f"CPU: {s.cpu_percent}% | RAM: {s.ram_percent}% | Disk: {s.disk_percent}%"

        tool_router.register("system.status", get_status_str, description="Get system telemetry")


atlas = AtlasCore()
