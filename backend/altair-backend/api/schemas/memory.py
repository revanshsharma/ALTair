"""Memory system request / response schemas."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class MemoryStoreRequest(BaseModel):
    content: str = Field(..., min_length=1)
    session_id: Optional[str] = None
    tags: List[str] = []
    permanent: bool = False


class MemoryEntry(BaseModel):
    id: int
    content: str
    session_id: Optional[str]
    tags: List[str]
    permanent: bool
    created_at: datetime


class MemoryHistoryResponse(BaseModel):
    entries: List[MemoryEntry]
    total: int
    session_id: Optional[str]


class MemorySearchRequest(BaseModel):
    query: str = Field(..., min_length=1)
    limit: int = Field(10, ge=1, le=100)
    session_id: Optional[str] = None
