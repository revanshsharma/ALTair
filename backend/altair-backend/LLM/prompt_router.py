"""
A.L.T.A.I.R — Prompt router.

Analyses user input and routes it to the appropriate subsystem handler
before (or instead of) sending it to the LLM.
"""

import re
from enum import Enum
from typing import Optional

from core.logger import get_logger

logger = get_logger(__name__)


class Intent(str, Enum):
    CHAT = "chat"
    OPEN_APP = "open_app"
    OPEN_URL = "open_url"
    SET_VOLUME = "set_volume"
    SYSTEM_STATUS = "system_status"
    SEARCH_WEB = "search_web"
    CLIPBOARD = "clipboard"
    UNKNOWN = "unknown"


_PATTERNS: list[tuple[re.Pattern, Intent]] = [
    (re.compile(r"\b(open|launch|start)\b.+\b(app|application|program)\b", re.I), Intent.OPEN_APP),
    (re.compile(r"\b(open|go to|navigate to|browse)\b.+(https?://|\.com|\.org|\.net)", re.I), Intent.OPEN_URL),
    (re.compile(r"\b(set|change|turn).+volume\b|\bvolume\s+\d+", re.I), Intent.SET_VOLUME),
    (re.compile(r"\b(system status|cpu|ram|memory usage|disk)\b", re.I), Intent.SYSTEM_STATUS),
    (re.compile(r"\b(search|look up|find|google|bing)\b", re.I), Intent.SEARCH_WEB),
    (re.compile(r"\b(clipboard|copy|paste)\b", re.I), Intent.CLIPBOARD),
]


def classify_intent(text: str) -> Intent:
    """
    Classify the user's intent from raw text using simple regex patterns.

    Returns an Intent enum value. Defaults to Intent.CHAT if no pattern matches.
    """
    for pattern, intent in _PATTERNS:
        if pattern.search(text):
            logger.debug("Intent classified as %s for input: '%s'", intent, text[:80])
            return intent
    return Intent.CHAT


def extract_app_name(text: str) -> Optional[str]:
    """Extract a probable application name from an OPEN_APP intent string."""
    match = re.search(r"\b(?:open|launch|start)\s+(?:the\s+)?([a-zA-Z0-9 _\-]+?)(?:\s+app|\s+application)?$", text, re.I)
    if match:
        return match.group(1).strip()
    return None


def extract_url(text: str) -> Optional[str]:
    """Extract a URL from an OPEN_URL intent string."""
    match = re.search(r"https?://[^\s]+|[\w\-]+\.(?:com|org|net|io|dev)[^\s]*", text, re.I)
    if match:
        url = match.group(0)
        if not url.startswith("http"):
            url = "https://" + url
        return url
    return None
