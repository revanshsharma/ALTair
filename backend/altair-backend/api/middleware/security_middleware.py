"""Security middleware — enforces localhost-only access."""

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)

_LOCALHOST_HOSTS = {"127.0.0.1", "::1", "localhost"}


class SecurityMiddleware(BaseHTTPMiddleware):
    """Block all requests that do not originate from localhost."""

    async def dispatch(self, request: Request, call_next):
        if settings.LOCALHOST_ONLY:
            client_host = request.client.host if request.client else ""
            if client_host not in _LOCALHOST_HOSTS:
                logger.warning("Blocked non-local request from %s", client_host)
                return JSONResponse(
                    status_code=403,
                    content={"detail": "A.L.T.A.I.R is localhost-only."},
                )
        return await call_next(request)
