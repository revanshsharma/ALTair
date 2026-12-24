"""
Memory system routes.

GET  /memory/history       — Retrieve conversation history.
POST /memory/store         — Persist a memory entry.
POST /memory/search        — Semantic/keyword memory search.
DELETE /memory/{session_id} — Clear a session's memory.
"""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException

from api.dependencies.common import get_memory_manager
from api.schemas.memory import (
    MemoryHistoryResponse,
    MemorySearchRequest,
    MemoryStoreRequest,
)
from core.logger import get_logger
from Memory.memory_manager import MemoryManager

logger = get_logger(__name__)
router = APIRouter()


@router.get("/history", response_model=MemoryHistoryResponse)
async def get_history(
    session_id: Optional[str] = None,
    limit: int = 50,
    memory: MemoryManager = Depends(get_memory_manager),
) -> MemoryHistoryResponse:
    """Retrieve stored memory entries, optionally filtered by session."""
    entries = await memory.get_history(session_id=session_id, limit=limit)
    return MemoryHistoryResponse(entries=entries, total=len(entries), session_id=session_id)


@router.post("/store")
async def store_memory(
    request: MemoryStoreRequest,
    memory: MemoryManager = Depends(get_memory_manager),
) -> dict:
    """Store a new memory entry."""
    entry_id = await memory.store(
        content=request.content,
        session_id=request.session_id,
        tags=request.tags,
        permanent=request.permanent,
    )
    return {"success": True, "id": entry_id}


@router.post("/search", response_model=MemoryHistoryResponse)
async def search_memory(
    request: MemorySearchRequest,
    memory: MemoryManager = Depends(get_memory_manager),
) -> MemoryHistoryResponse:
    """Search memory entries by keyword or semantic similarity."""
    entries = await memory.search(
        query=request.query,
        limit=request.limit,
        session_id=request.session_id,
    )
    return MemoryHistoryResponse(entries=entries, total=len(entries), session_id=request.session_id)


@router.delete("/{session_id}")
async def clear_session_memory(
    session_id: str,
    memory: MemoryManager = Depends(get_memory_manager),
) -> dict:
    """Delete all memory entries for a given session."""
    deleted = await memory.clear_session(session_id)
    return {"success": True, "deleted_count": deleted, "session_id": session_id}
