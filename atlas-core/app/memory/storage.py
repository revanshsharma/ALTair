"""Database access for memory items and chat history. No business rules here."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.db import ChatMessage, MemoryItem


def add_memory(db: Session, *, kind: str, content: str, session_id: str | None, tags: list[str], sensitive: bool) -> MemoryItem:
    item = MemoryItem(kind=kind, content=content, session_id=session_id, tags=tags, sensitive=sensitive)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def get_memory(db: Session, item_id: str) -> MemoryItem | None:
    return db.get(MemoryItem, item_id)


def list_memory(db: Session, *, session_id: str | None, kind: str | None, limit: int, offset: int) -> list[MemoryItem]:
    stmt = select(MemoryItem).order_by(MemoryItem.created_at.desc())
    if session_id is not None:
        stmt = stmt.where(MemoryItem.session_id == session_id)
    if kind is not None:
        stmt = stmt.where(MemoryItem.kind == kind)
    return list(db.scalars(stmt.limit(limit).offset(offset)))


def delete_memory(db: Session, item: MemoryItem) -> None:
    db.delete(item)
    db.commit()


def save_message(db: Session, *, session_id: str, role: str, content: str, provider: str | None, model: str | None) -> None:
    db.add(ChatMessage(session_id=session_id, role=role, content=content, provider=provider, model=model))


def recent_messages(db: Session, session_id: str, limit: int) -> list[ChatMessage]:
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.id.desc())
        .limit(limit)
    )
    rows = list(db.scalars(stmt))
    rows.reverse()
    return rows
