"""In-memory sliding-window rate limiter, one window per client.

Good for one server process. For several processes, move the counters to a
shared store (for example Redis); this is listed in the README as future work.
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.errors import AtlasError


class SlidingWindowLimiter:
    def __init__(self, limit: int, window_seconds: float = 60.0):
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str, now: float | None = None) -> bool:
        """Record a request. Return False if the client is over the limit."""
        now = time.monotonic() if now is None else now
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                return False
            q.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


def rate_limit(request: Request) -> None:
    limiter: SlidingWindowLimiter = request.app.state.limiter
    client = request.client.host if request.client else "unknown"
    auth = request.headers.get("authorization", "")
    # Key on the token so one caller cannot starve another, and fall back to the address.
    key = auth[-16:] if auth else client
    if not limiter.hit(key):
        raise AtlasError(429, "rate_limited", "Too many requests. Wait a minute and try again.")
