"""
A.L.T.A.I.R — Gesture Actions.

Maps gesture names to OS-level action handlers.
Each action is an async callable that takes optional x/y coordinates.
"""

import asyncio
from typing import Any, Callable, Dict, Optional

from core.logger import get_logger

logger = get_logger(__name__)


class GestureActions:
    """Registry of named OS actions triggered by gestures."""

    def __init__(self) -> None:
        self._actions: Dict[str, Callable] = {
            "left_click": self.left_click,
            "right_click": self.right_click,
            "double_click": self.double_click,
            "scroll_up": self.scroll_up,
            "scroll_down": self.scroll_down,
            "drag_start": self.drag_start,
            "drag_end": self.drag_end,
            "go_back": self.go_back,
            "go_forward": self.go_forward,
            "pause": self.noop,
            "noop": self.noop,
        }

    async def dispatch(self, action: str, x: Optional[float] = None, y: Optional[float] = None) -> None:
        """Dispatch a named action."""
        fn = self._actions.get(action, self.noop)
        await fn(x=x, y=y)

    async def left_click(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.click, button="left")

    async def right_click(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.click, button="right")

    async def double_click(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.doubleClick)

    async def scroll_up(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.scroll, 5)

    async def scroll_down(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.scroll, -5)

    async def drag_start(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.mouseDown)

    async def drag_end(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.mouseUp)

    async def go_back(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.hotkey, "alt", "left")

    async def go_forward(self, x=None, y=None) -> None:
        import pyautogui
        await asyncio.to_thread(pyautogui.hotkey, "alt", "right")

    async def noop(self, x=None, y=None) -> None:
        pass
