"""
A.L.T.A.I.R — Application Launcher.

Opens installed applications and URLs using the OS-level launcher.
Applications must be whitelisted in the security layer before launch.
"""

import asyncio
import subprocess
import webbrowser
from typing import Optional

from core.logger import get_logger
from security.command_filter import CommandFilter

logger = get_logger(__name__)

_filter = CommandFilter()


class AppLauncher:
    """Launches applications and URLs safely."""

    async def open_app(self, app_name: str) -> str:
        """
        Open an installed application by name.

        The app name must pass the command filter whitelist.
        Uses `subprocess.Popen` on Windows/Linux, `open` on macOS.
        """
        if not _filter.is_allowed_app(app_name):
            raise ValueError(f"Application '{app_name}' is not on the launch whitelist.")

        logger.info("Launching application: %s", app_name)
        try:
            await asyncio.to_thread(self._launch_app, app_name)
            return f"Launched: {app_name}"
        except Exception as exc:
            logger.error("App launch failed for '%s': %s", app_name, exc)
            raise

    async def open_url(self, url: str) -> str:
        """Open a URL in the system default browser."""
        if not url.startswith(("http://", "https://")):
            url = "https://" + url
        logger.info("Opening URL: %s", url)
        await asyncio.to_thread(webbrowser.open, url)
        return f"Opened URL: {url}"

    def _launch_app(self, app_name: str) -> None:
        """Platform-specific app launch."""
        import sys
        import platform

        os_name = platform.system()
        if os_name == "Darwin":
            subprocess.Popen(["open", "-a", app_name])
        elif os_name == "Windows":
            subprocess.Popen(["start", app_name], shell=True)
        else:
            # Linux — attempt to run the lowercase name directly
            subprocess.Popen([app_name.lower()])
