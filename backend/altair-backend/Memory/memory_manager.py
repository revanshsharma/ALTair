"""
A.L.T.A.I.R — Memory Manager.

High-level async interface for all memory operations.
Delegates persistence to the SQLite layer.
"""

import asyncio
from datetime import datetime
from typing import Any, Dict, List, Optional

from core.logger import get_logger
from Memory.sqlite_memory import (
    delete_session,
    fetch_conversation,
    fetch_memory,
    insert_conversation,
    insert_memory,
    search_memory,
)

logger = get_logger(__name__)


class MemoryManager:
    """Async wrapper around SQLite memory storage."""

    def __init__(self) -> None:
        self._loop = None

    async def store(
        self,
        content: str,
        session_id: Optional[str] = None,
        tags: Optional[List[str]] = None,
        permanent: bool = False,
    ) -> int:
        """Persist a new memory entry and return its ID."""
        entry_id = await asyncio.to_thread(
            insert_memory, content, session_id, tags or [], permanent
        )
        logger.debug("Memory stored: id=%d, session=%s", entry_id, session_id)
        return entry_id

    async def store_exchange(self, session_id: str, user_msg: str, assistant_msg: str) -> None:
        """Store a user/assistant exchange in the conversation log."""
        await asyncio.to_thread(insert_conversation, session_id, "user", user_msg)
        await asyncio.to_thread(insert_conversation, session_id, "assistant", assistant_msg)

    async def get_history(
        self,
        session_id: Optional[str] = None,
        limit: int = 50,
    ) -> List[Dict[str, Any]]:
        """Return memory entries as a list of dicts."""
        rows = await asyncio.to_thread(fetch_memory, session_id, limit)
        return rows

    async def get_context(self, session_id: str, limit: int = 20) -> List[Dict[str, str]]:
        """Return conversation turns formatted for LLM context injection."""
        rows = await asyncio.to_thread(fetch_conversation, session_id, limit)
        return [{"role": r["role"], "content": r["content"]} for r in rows]

    async def search(
        self,
        query: str,
        limit: int = 10,
        session_id: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Search memory entries by keyword."""
        rows = await asyncio.to_thread(search_memory, query, session_id, limit)
        return rows

    async def clear_session(self, session_id: str) -> int:
        """Delete all memory and conversation data for a session."""
        deleted = await asyncio.to_thread(delete_session, session_id)
        logger.info("Cleared session memory: %s (%d rows)", session_id, deleted)
        return deleted
