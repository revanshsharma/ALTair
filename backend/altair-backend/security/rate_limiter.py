"""
A.L.T.A.I.R — Rate Limiter.

Simple in-memory sliding-window rate limiter for API endpoints.
For production, swap the in-memory store for Redis.
"""

import asyncio
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional

from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)


class RateLimiter:
    """
    Sliding-window rate limiter.

    Tracks request counts per client key within a rolling time window.
    """

    def __init__(
        self,
        max_requests: int = settings.RATE_LIMIT_REQUESTS,
        window_seconds: int = settings.RATE_LIMIT_WINDOW,
    ) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._windows: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = asyncio.Lock()

    async def is_allowed(self, client_key: str) -> bool:
        """
        Return True if the client is within the rate limit.

        Args:
            client_key: A unique identifier for the client (IP, session ID, etc.).
        """
        async with self._lock:
            now = time.monotonic()
            window = self._windows[client_key]

            # Remove timestamps outside the sliding window
            cutoff = now - self.window_seconds
            while window and window[0] < cutoff:
                window.popleft()

            if len(window) >= self.max_requests:
                logger.warning(
                    "Rate limit exceeded for '%s': %d requests in %ds window",
                    client_key, len(window), self.window_seconds,
                )
                return False

            window.append(now)
            return True

    async def reset(self, client_key: str) -> None:
        """Reset the rate limit counter for a specific client."""
        async with self._lock:
            self._windows.pop(client_key, None)


rate_limiter = RateLimiter()
