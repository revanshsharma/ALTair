"""
A.L.T.A.I.R — Input Validator.

General-purpose input validation utilities used across routes and tools.
"""

import re
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from core.logger import get_logger

logger = get_logger(__name__)

_URL_PATTERN = re.compile(
    r"^(https?://)?"
    r"([\w\-]+\.)+[\w\-]+"
    r"(:\d+)?(/[\w\-._~:/?#\[\]@!$&'()*+,;=%]*)?$"
)


def is_valid_url(url: str) -> bool:
    """Return True if the string is a plausible HTTP/HTTPS URL."""
    return bool(_URL_PATTERN.match(url.strip()))


def is_safe_path(base: Path, candidate: str) -> bool:
    """
    Return True if `candidate` resolves to a path inside `base`.

    Protects against path traversal attacks (../../etc).
    """
    try:
        resolved = (base / candidate).resolve()
        return str(resolved).startswith(str(base.resolve()))
    except Exception:
        return False


def sanitise_shell_arg(value: str) -> str:
    """
    Strip characters that could be used for shell injection from a string.

    This is a defence-in-depth measure — prefer whitelists over sanitisation.
    """
    return re.sub(r"[;&|`$<>(){}]", "", value)


def validate_session_id(session_id: str) -> bool:
    """Return True if the session ID is a valid UUID-like string."""
    return bool(re.match(r"^[a-f0-9\-]{8,36}$", session_id, re.I))
