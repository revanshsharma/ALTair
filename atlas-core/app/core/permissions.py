"""Capability checks. A route names the capability it needs. If the server's
granted set does not include it, the request is refused with 403.

Granted capabilities come from the PERMISSIONS setting. Tools, vision and
gesture control are not granted by default.
"""

from __future__ import annotations

from fastapi import Request

from app.config import KNOWN_PERMISSIONS
from app.core.errors import AtlasError


def granted(request: Request) -> set[str]:
    return request.app.state.settings.granted_permissions()


def require_capability(capability: str):
    if capability not in KNOWN_PERMISSIONS:
        raise ValueError(f"unknown capability: {capability}")

    def _check(request: Request) -> None:
        if capability not in granted(request):
            raise AtlasError(403, "permission_denied", f"This action needs the '{capability}' permission, which is not turned on.")

    return _check
