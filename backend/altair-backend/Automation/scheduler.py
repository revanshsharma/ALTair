"""
A.L.T.A.I.R — Scheduler.

Runs periodic or one-shot async jobs on a cron-like schedule.
Uses APScheduler (AsyncIOScheduler) for flexibility.
Falls back to a simple asyncio-based interval runner if APScheduler is unavailable.
"""

import asyncio
from typing import Any, Callable, Dict, List, Optional

from core.logger import get_logger

logger = get_logger(__name__)


class SimpleScheduler:
    """Minimal interval-based scheduler using asyncio tasks."""

    def __init__(self) -> None:
        self._jobs: Dict[str, asyncio.Task] = {}

    def add_interval_job(
        self,
        job_id: str,
        func: Callable,
        seconds: float,
        *args,
        **kwargs,
    ) -> None:
        """Schedule a function to run every `seconds` seconds."""
        if job_id in self._jobs:
            logger.warning("Job '%s' already scheduled — replacing", job_id)
            self._jobs[job_id].cancel()

        async def _loop():
            while True:
                await asyncio.sleep(seconds)
                try:
                    if asyncio.iscoroutinefunction(func):
                        await func(*args, **kwargs)
                    else:
                        func(*args, **kwargs)
                except asyncio.CancelledError:
                    break
                except Exception as exc:
                    logger.error("Scheduled job '%s' error: %s", job_id, exc)

        self._jobs[job_id] = asyncio.create_task(_loop())
        logger.info("Scheduled interval job '%s' every %.1fs", job_id, seconds)

    def remove_job(self, job_id: str) -> bool:
        """Cancel and remove a scheduled job."""
        task = self._jobs.pop(job_id, None)
        if task:
            task.cancel()
            logger.info("Removed scheduled job '%s'", job_id)
            return True
        return False

    def list_jobs(self) -> List[str]:
        """Return IDs of all active scheduled jobs."""
        return list(self._jobs.keys())


scheduler = SimpleScheduler()
