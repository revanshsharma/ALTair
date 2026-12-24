"""
A.L.T.A.I.R — Tool router.
Maps tool names to their implementations and enforces the whitelist.
"""

from typing import Any, Callable, Dict, Optional

from core.logger import get_logger
from security.command_filter import CommandFilter

logger = get_logger(__name__)


class ToolRouter:
    """
    Central registry for all executable tools.

    Tools must be explicitly registered before they can be invoked.
    All invocations pass through the security command filter.
    """

    def __init__(self) -> None:
        self._registry: Dict[str, Callable] = {}
        self._filter = CommandFilter()

    def register(self, name: str, func: Callable, *, description: str = "") -> None:
        """Register a tool under a given name."""
        self._registry[name] = func
        logger.debug("Tool registered: %s — %s", name, description or "(no description)")

    def list_tools(self) -> Dict[str, str]:
        """Return all registered tool names."""
        return {name: getattr(func, "__doc__", "") or "" for name, func in self._registry.items()}

    async def invoke(self, name: str, **kwargs: Any) -> Any:
        """
        Invoke a registered tool by name.

        Raises:
            ValueError: If the tool is not registered or fails the security filter.
            RuntimeError: If the tool raises during execution.
        """
        if name not in self._registry:
            raise ValueError(f"Unknown tool: '{name}'. Available: {list(self._registry)}")

        if not self._filter.is_allowed(name, kwargs):
            raise ValueError(f"Tool invocation blocked by security filter: '{name}'")

        logger.info("Invoking tool: %s | args: %s", name, kwargs)
        func = self._registry[name]
        try:
            import asyncio

            if asyncio.iscoroutinefunction(func):
                return await func(**kwargs)
            return func(**kwargs)
        except Exception as exc:
            logger.error("Tool '%s' raised: %s", name, exc)
            raise RuntimeError(f"Tool '{name}' failed: {exc}") from exc


tool_router = ToolRouter()
