"""
A.L.T.A.I.R — Command Filter.

Whitelist-based tool and application invocation guard.
No tool or application executes without passing through this filter.
"""

from typing import Any, Dict, Set

from core.logger import get_logger

logger = get_logger(__name__)

# --- Tool whitelist ---
_ALLOWED_TOOLS: Set[str] = {
    "system.open_app",
    "system.open_url",
    "system.set_volume",
    "system.clipboard_read",
    "system.clipboard_write",
    "system.screenshot",
    "browser.open",
    "browser.fetch_text",
    "file.read",
    "file.write",
    "file.list",
    "file.delete",
    "media.play_pause",
    "media.next_track",
    "media.prev_track",
    "media.screenshot",
    "memory.store",
    "memory.read",
    "llm.generate",
    "llm.stream",
    "search.web",
    "gesture.dispatch",
}

# --- Blocked keywords that must never appear in tool args ---
_BLOCKED_PATTERNS: Set[str] = {
    "rm -rf",
    "sudo",
    "chmod",
    "chown",
    "dd if=",
    "mkfs",
    "format c:",
    "del /f",
    "> /dev/",
    "shutdown",
    "reboot",
    "halt",
}

# --- Application whitelist ---
_ALLOWED_APPS: Set[str] = {
    "notepad",
    "calculator",
    "chrome",
    "firefox",
    "brave",
    "edge",
    "safari",
    "code",
    "vscode",
    "terminal",
    "iterm",
    "spotify",
    "vlc",
    "discord",
    "slack",
    "zoom",
    "obs",
    "finder",
    "explorer",
    "files",
    "settings",
    "system preferences",
    "task manager",
}


class CommandFilter:
    """
    Validates tool and app invocation requests against configured whitelists.

    This is the security boundary between AI reasoning and OS execution.
    The AI may only interact with the OS through tools that pass this filter.
    """

    def is_allowed(self, tool_name: str, args: Dict[str, Any]) -> bool:
        """
        Return True if the tool invocation is permitted.

        Checks:
        1. Tool name must be in the whitelist.
        2. No arg value may contain a blocked pattern.
        """
        if tool_name not in _ALLOWED_TOOLS:
            logger.warning("Blocked tool invocation: '%s'", tool_name)
            return False

        for key, value in args.items():
            str_val = str(value).lower()
            for pattern in _BLOCKED_PATTERNS:
                if pattern in str_val:
                    logger.warning(
                        "Blocked tool '%s': arg '%s' contains blocked pattern '%s'",
                        tool_name, key, pattern,
                    )
                    return False

        return True

    def is_allowed_app(self, app_name: str) -> bool:
        """Return True if the application name is on the launch whitelist."""
        normalised = app_name.strip().lower()
        # Partial match — "google chrome" matches "chrome"
        for allowed in _ALLOWED_APPS:
            if allowed in normalised or normalised in allowed:
                return True
        logger.warning("Blocked app launch: '%s'", app_name)
        return False

    def add_tool(self, tool_name: str) -> None:
        """Dynamically add a tool to the whitelist."""
        _ALLOWED_TOOLS.add(tool_name)
        logger.info("Tool added to whitelist: '%s'", tool_name)

    def add_app(self, app_name: str) -> None:
        """Dynamically add an app to the launch whitelist."""
        _ALLOWED_APPS.add(app_name.lower().strip())
        logger.info("App added to whitelist: '%s'", app_name)
