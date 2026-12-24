"""Access token check.

The API uses one bearer token (API_TOKEN). Clients send it as
`Authorization: Bearer <token>`. The comparison is constant time. If no token
is configured, protected routes refuse every request, so an unset server is
never open by accident.
"""

from __future__ import annotations

import hmac

from fastapi import Request

from app.core.errors import AtlasError


def require_token(request: Request) -> None:
    expected = request.app.state.settings.api_token.get_secret_value()
    if not expected:
        raise AtlasError(503, "server_not_configured", "The server has no access token set yet.")

    header = request.headers.get("authorization", "")
    scheme, _, presented = header.partition(" ")
    if scheme.lower() != "bearer" or not presented:
        raise AtlasError(401, "unauthorized", "Missing or invalid access token.")
    if not hmac.compare_digest(presented.strip().encode(), expected.encode()):
        raise AtlasError(401, "unauthorized", "Missing or invalid access token.")
