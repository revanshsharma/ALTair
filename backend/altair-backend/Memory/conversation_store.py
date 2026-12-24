"""
A.L.T.A.I.R — Conversation store.

Wraps the SQLite conversation table with a simple session-oriented API.
Used by the voice pipeline and chat route for session continuity.
"""

import asyncio
from typing import Dict, List

from Memory.sqlite_memory import fetch_conversation, insert_conversation


class ConversationStore:
    """Session-based conversation storage."""

    async def append(self, session_id: str, role: str, content: str) -> None:
        """Append a single message to the conversation log."""
        await asyncio.to_thread(insert_conversation, session_id, role, content)

    async def get(self, session_id: str, limit: int = 40) -> List[Dict]:
        """Retrieve the most recent messages for a session."""
        return await asyncio.to_thread(fetch_conversation, session_id, limit)

    async def as_context(self, session_id: str, limit: int = 20) -> List[Dict[str, str]]:
        """Return conversation as role/content dicts for LLM context injection."""
        rows = await self.get(session_id, limit)
        return [{"role": r["role"], "content": r["content"]} for r in rows]
