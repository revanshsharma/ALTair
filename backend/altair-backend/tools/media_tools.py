"""
A.L.T.A.I.R — Media Tools.

Control media playback and capture screenshots.
"""

import asyncio
import subprocess
from typing import Optional

from core.logger import get_logger

logger = get_logger(__name__)


class MediaTools:
    """System media control utilities."""

    async def play_pause(self) -> str:
        """Toggle media play/pause using platform-specific hotkey."""
        return await self._send_media_key("play_pause")

    async def next_track(self) -> str:
        """Skip to the next media track."""
        return await self._send_media_key("next_track")

    async def prev_track(self) -> str:
        """Skip to the previous media track."""
        return await self._send_media_key("prev_track")

    async def take_screenshot(self, output_path: Optional[str] = None) -> str:
        """
        Capture a screenshot and save it.

        Returns the path to the saved file.
        """
        import platform
        import time
        from pathlib import Path
        from core.config import BASE_DIR

        if not output_path:
            output_path = str(BASE_DIR / "data" / "cache" / f"screenshot_{int(time.time())}.png")

        Path(output_path).parent.mkdir(parents=True, exist_ok=True)

        try:
            import pyautogui
            await asyncio.to_thread(pyautogui.screenshot, output_path)
            logger.info("Screenshot saved to %s", output_path)
            return output_path
        except Exception as exc:
            logger.error("Screenshot failed: %s", exc)
            raise

    async def _send_media_key(self, key: str) -> str:
        """Send a media key via pyautogui hotkey."""
        import pyautogui

        key_map = {
            "play_pause": "playpause",
            "next_track": "nexttrack",
            "prev_track": "prevtrack",
        }
        hotkey = key_map.get(key, "playpause")
        await asyncio.to_thread(pyautogui.press, hotkey)
        return f"Media key sent: {hotkey}"
