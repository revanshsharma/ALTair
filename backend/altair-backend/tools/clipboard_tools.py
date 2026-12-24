"""
A.L.T.A.I.R — Clipboard Tools.

Read and write the system clipboard using pyperclip.
"""

import asyncio
from typing import Optional

from core.logger import get_logger

logger = get_logger(__name__)


class ClipboardTools:
    """Async clipboard read/write utilities."""

    @staticmethod
    async def read() -> str:
        """Read and return the current clipboard contents."""
        try:
            import pyperclip
            return await asyncio.to_thread(pyperclip.paste)
        except Exception as exc:
            logger.error("Clipboard read failed: %s", exc)
            return ""

    @staticmethod
    async def write(text: str) -> None:
        """Write text to the clipboard."""
        try:
            import pyperclip
            await asyncio.to_thread(pyperclip.copy, text)
            logger.debug("Clipboard updated (%d chars)", len(text))
        except Exception as exc:
            logger.error("Clipboard write failed: %s", exc)
            raise
