"""
A.L.T.A.I.R — Event Triggers.

Maps system events and voice commands to workflow or tool invocations.
"""

import asyncio
from typing import Any, Callable, Dict, List

from core.logger import get_logger

logger = get_logger(__name__)


class TriggerRegistry:
    """
    Maps event types to handler callbacks.

    Events can be fired by the voice pipeline, gesture engine,
    system monitors, or any other subsystem.
    """

    def __init__(self) -> None:
        self._handlers: Dict[str, List[Callable]] = {}

    def on(self, event: str, handler: Callable) -> None:
        """Register a handler for a named event."""
        if event not in self._handlers:
            self._handlers[event] = []
        self._handlers[event].append(handler)
        logger.debug("Trigger registered: '%s'", event)

    async def fire(self, event: str, payload: Any = None) -> None:
        """
        Fire an event, invoking all registered handlers.

        Handlers are called concurrently.
        """
        handlers = self._handlers.get(event, [])
        if not handlers:
            logger.debug("Trigger fired with no handlers: '%s'", event)
            return

        logger.info("Firing trigger: '%s' (%d handlers)", event, len(handlers))
        tasks = []
        for handler in handlers:
            if asyncio.iscoroutinefunction(handler):
                tasks.append(asyncio.create_task(handler(payload)))
            else:
                try:
                    handler(payload)
                except Exception as exc:
                    logger.warning("Sync trigger handler error for '%s': %s", event, exc)

        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)

    def list_events(self) -> List[str]:
        return list(self._handlers.keys())


triggers = TriggerRegistry()
