from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.config import Settings
from app.core.errors import AtlasError
from app.core.permissions import require_capability
from app.deps import get_db, get_settings
from app.memory.manager import MemoryManager
from app.models.db import AuditLog, MemoryItem
from app.schemas.api import MemoryCreate, MemoryKind, MemoryOut, MemoryUpdate

router = APIRouter(tags=["memory"])


def _out(item: MemoryItem) -> MemoryOut:
    return MemoryOut(
        id=item.id,
        kind=item.kind,
        content=item.content,
        session_id=item.session_id,
        tags=list(item.tags or []),
        sensitive=item.sensitive,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def _audit(db: Session, action: str, detail: str = "") -> None:
    db.add(AuditLog(action=action, detail=detail))
    db.commit()


@router.get("/memory", response_model=list[MemoryOut], dependencies=[Depends(require_capability("memory.read"))])
def list_memory(
    session_id: str | None = Query(default=None, max_length=64),
    kind: MemoryKind | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[MemoryOut]:
    items = MemoryManager(db).list(session_id=session_id, kind=kind, limit=limit, offset=offset)
    return [_out(i) for i in items]


@router.post("/memory", response_model=MemoryOut, status_code=201, dependencies=[Depends(require_capability("memory.write"))])
def create_memory(body: MemoryCreate, db: Session = Depends(get_db), settings: Settings = Depends(get_settings)) -> MemoryOut:
    if len(body.content) > settings.max_memory_chars:
        raise AtlasError(422, "invalid_input", "Invalid input: content: too long for a memory item.")
    item = MemoryManager(db).add(
        kind=body.kind,
        content=body.content,
        session_id=body.session_id,
        tags=body.tags,
        sensitive=body.sensitive,
    )
    _audit(db, "memory.create", f"kind={item.kind}")
    return _out(item)


@router.put("/memory/{item_id}", response_model=MemoryOut, dependencies=[Depends(require_capability("memory.write"))])
def update_memory(item_id: str, body: MemoryUpdate, db: Session = Depends(get_db), settings: Settings = Depends(get_settings)) -> MemoryOut:
    mgr = MemoryManager(db)
    item = mgr.get(item_id)
    if item is None:
        raise AtlasError(404, "not_found", "That memory item does not exist.")
    if body.content is not None and len(body.content) > settings.max_memory_chars:
        raise AtlasError(422, "invalid_input", "Invalid input: content: too long for a memory item.")
    item = mgr.update(item, content=body.content, tags=body.tags, sensitive=body.sensitive)
    _audit(db, "memory.update", f"id={item_id}")
    return _out(item)


@router.delete("/memory/{item_id}", status_code=204, dependencies=[Depends(require_capability("memory.write"))])
def delete_memory(item_id: str, db: Session = Depends(get_db)) -> Response:
    mgr = MemoryManager(db)
    item = mgr.get(item_id)
    if item is None:
        raise AtlasError(404, "not_found", "That memory item does not exist.")
    mgr.delete(item)
    _audit(db, "memory.delete", f"id={item_id}")
    return Response(status_code=204)
