"""
A.L.T.A.I.R — Permissions system.
Defines capability tiers and enforces what each subsystem may do.
"""

from enum import Enum
from typing import Set

from core.logger import get_logger

logger = get_logger(__name__)


class PermissionLevel(str, Enum):
    READ_ONLY = "read_only"
    STANDARD = "standard"
    ELEVATED = "elevated"
    SYSTEM = "system"


# Capabilities available at each permission level (cumulative)
_LEVEL_CAPS: dict[PermissionLevel, Set[str]] = {
    PermissionLevel.READ_ONLY: {
        "system.status",
        "memory.read",
        "llm.chat",
        "voice.listen",
    },
    PermissionLevel.STANDARD: {
        "system.open_url",
        "system.open_app",
        "system.clipboard",
        "memory.write",
        "gesture.control",
        "tools.browser",
        "tools.media",
    },
    PermissionLevel.ELEVATED: {
        "system.volume",
        "system.files",
        "tools.file",
        "automation.schedule",
        "osint.search",
    },
    PermissionLevel.SYSTEM: {
        "system.execute",
        "security.override",
        "automation.workflow",
    },
}


def get_capabilities(level: PermissionLevel) -> Set[str]:
    """Return the full set of capabilities for a given level (cumulative)."""
    caps: Set[str] = set()
    for lvl in PermissionLevel:
        caps |= _LEVEL_CAPS[lvl]
        if lvl == level:
            break
    return caps


def has_permission(level: PermissionLevel, capability: str) -> bool:
    """Return True if the given level includes the requested capability."""
    allowed = get_capabilities(level)
    result = capability in allowed
    if not result:
        logger.warning("Permission denied: %s requires level above %s", capability, level)
    return result
