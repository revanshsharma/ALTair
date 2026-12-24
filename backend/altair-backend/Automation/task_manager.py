"""
A.L.T.A.I.R — Task Manager.

Manages a queue of async tasks with status tracking.
Tasks can be submitted, cancelled, and monitored.
"""

import asyncio
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable, Coroutine, Dict, List, Optional

from core.logger import get_logger

logger = get_logger(__name__)


class TaskStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class Task:
    id: str
    name: str
    status: TaskStatus = TaskStatus.PENDING
    result: Optional[Any] = None
    error: Optional[str] = None
    _asyncio_task: Optional[asyncio.Task] = field(default=None, repr=False)


class TaskManager:
    """Async task queue with lifecycle tracking."""

    def __init__(self) -> None:
        self._tasks: Dict[str, Task] = {}

    async def submit(
        self,
        coro: Coroutine,
        name: str = "unnamed",
    ) -> str:
        """
        Submit a coroutine as a background task.

        Returns the task ID.
        """
        task_id = str(uuid.uuid4())
        record = Task(id=task_id, name=name, status=TaskStatus.PENDING)
        self._tasks[task_id] = record

        async def _wrapped():
            record.status = TaskStatus.RUNNING
            try:
                record.result = await coro
                record.status = TaskStatus.COMPLETED
                logger.info("Task '%s' [%s] completed", name, task_id)
            except asyncio.CancelledError:
                record.status = TaskStatus.CANCELLED
                logger.info("Task '%s' [%s] cancelled", name, task_id)
            except Exception as exc:
                record.status = TaskStatus.FAILED
                record.error = str(exc)
                logger.error("Task '%s' [%s] failed: %s", name, task_id, exc)

        record._asyncio_task = asyncio.create_task(_wrapped())
        logger.info("Task submitted: '%s' [%s]", name, task_id)
        return task_id

    def get(self, task_id: str) -> Optional[Task]:
        """Return the task record for a given ID."""
        return self._tasks.get(task_id)

    def list_all(self) -> List[Dict[str, Any]]:
        """Return a summary list of all tasks."""
        return [
            {"id": t.id, "name": t.name, "status": t.status, "error": t.error}
            for t in self._tasks.values()
        ]

    async def cancel(self, task_id: str) -> bool:
        """Cancel a running task by ID."""
        task = self._tasks.get(task_id)
        if not task or not task._asyncio_task:
            return False
        task._asyncio_task.cancel()
        return True


task_manager = TaskManager()
