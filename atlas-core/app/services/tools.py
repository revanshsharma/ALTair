"""Tool registry. Only read-only, harmless tools are registered in this build.

There is no shell, no file write, no URL fetch and no OS control here. Adding
any of those means a new reviewed entry, a capability, and an audit line.
"""

from __future__ import annotations

import datetime as _dt
import platform
import sys
from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    run: Callable[[dict], dict]


def _clock_now(_: dict) -> dict:
    now = _dt.datetime.now(_dt.timezone.utc)
    return {"utc": now.isoformat(timespec="seconds")}


def _system_info(_: dict) -> dict:
    return {
        "platform": platform.system(),
        "release": platform.release(),
        "python": f"{sys.version_info.major}.{sys.version_info.minor}",
    }


REGISTRY: dict[str, Tool] = {
    "clock.now": Tool("clock.now", "Current time in UTC.", _clock_now),
    "system.info": Tool("system.info", "Operating system and Python version (read only).", _system_info),
}


def list_tools() -> list[dict]:
    return [{"name": t.name, "description": t.description} for t in REGISTRY.values()]


def get_tool(name: str) -> Tool | None:
    return REGISTRY.get(name)
