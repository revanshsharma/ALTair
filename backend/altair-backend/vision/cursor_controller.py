"""
A.L.T.A.I.R — Cursor Controller.

Wraps pyautogui to provide async-safe cursor and mouse control.
All blocking calls run in a thread pool executor.
"""

import asyncio
from typing import Tuple

from core.logger import get_logger

logger = get_logger(__name__)


def _get_screen_size() -> Tuple[int, int]:
    try:
        import pyautogui
        return pyautogui.size()
    except Exception:
        return (1920, 1080)


class CursorController:
    """Async wrapper for cursor/mouse operations via pyautogui."""

    def __init__(self) -> None:
        self._dragging = False

    async def move_to_normalised(self, nx: float, ny: float, duration: float = 0.05) -> None:
        """Move cursor to normalised [0,1] screen coordinates."""
        w, h = _get_screen_size()
        x, y = int(nx * w), int(ny * h)
        await asyncio.to_thread(self._move, x, y, duration)

    async def move_to(self, x: int, y: int, duration: float = 0.05) -> None:
        await asyncio.to_thread(self._move, x, y, duration)

    async def click(self) -> None:
        await asyncio.to_thread(self._click, "left")

    async def double_click(self) -> None:
        await asyncio.to_thread(self._double_click)

    async def right_click(self) -> None:
        await asyncio.to_thread(self._click, "right")

    async def drag_start(self) -> None:
        self._dragging = True
        await asyncio.to_thread(self._mouse_down)

    async def drag_end(self) -> None:
        if self._dragging:
            self._dragging = False
            await asyncio.to_thread(self._mouse_up)

    async def scroll(self, clicks: int) -> None:
        await asyncio.to_thread(self._scroll, clicks)

    # --- Sync helpers (run in thread pool) ---

    def _move(self, x: int, y: int, duration: float) -> None:
        import pyautogui
        pyautogui.moveTo(x, y, duration=duration)

    def _click(self, button: str = "left") -> None:
        import pyautogui
        pyautogui.click(button=button)

    def _double_click(self) -> None:
        import pyautogui
        pyautogui.doubleClick()

    def _mouse_down(self) -> None:
        import pyautogui
        pyautogui.mouseDown()

    def _mouse_up(self) -> None:
        import pyautogui
        pyautogui.mouseUp()

    def _scroll(self, clicks: int) -> None:
        import pyautogui
        pyautogui.scroll(clicks)
