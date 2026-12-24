"""Memory facade used by the orchestrator and the routes.

Separation rules:
- Memory items are what the user chose to keep. They can be listed, changed and deleted.
- Chat history is short-term context per session.
- Training candidates are kept in their own table and are never memory.
- Sensitive items are never sent to a model unless the caller asks for them.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.memory import retrieval, storage
from app.models.db import MemoryItem

MEMORY_KINDS = ("preference", "fact", "note")


class MemoryManager:
    def __init__(self, db: Session):
        self.db = db

    def add(self, *, kind: str, content: str, session_id: str | None, tags: list[str], sensitive: bool) -> MemoryItem:
        return storage.add_memory(self.db, kind=kind, content=content, session_id=session_id, tags=tags, sensitive=sensitive)

    def list(self, *, session_id: str | None, kind: str | None, limit: int, offset: int) -> list[MemoryItem]:
        return storage.list_memory(self.db, session_id=session_id, kind=kind, limit=limit, offset=offset)

    def get(self, item_id: str) -> MemoryItem | None:
        return storage.get_memory(self.db, item_id)

    def update(self, item: MemoryItem, *, content: str | None, tags: list[str] | None, sensitive: bool | None) -> MemoryItem:
        if content is not None:
            item.content = content
        if tags is not None:
            item.tags = tags
        if sensitive is not None:
            item.sensitive = sensitive
        self.db.commit()
        self.db.refresh(item)
        return item

    def delete(self, item: MemoryItem) -> None:
        storage.delete_memory(self.db, item)

    def for_prompt(self, query: str, limit: int = 8) -> list[str]:
        """Memory lines to place in the system instructions for this query."""
        items = storage.list_memory(self.db, session_id=None, kind=None, limit=500, offset=0)
        return [i.content for i in retrieval.relevant_memories(query, items, limit)]

    def remember_exchange(self, *, session_id: str, role: str, content: str, provider: str | None, model: str | None) -> None:
        storage.save_message(self.db, session_id=session_id, role=role, content=content, provider=provider, model=model)

    def history(self, session_id: str, limit: int) -> list[dict]:
        return [
            {"role": m.role, "content": m.content}
            for m in storage.recent_messages(self.db, session_id, limit)
        ]
