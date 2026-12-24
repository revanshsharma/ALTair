"""Retrieval of relevant long-term memory and short-term history.

Long-term memory uses keyword overlap scoring. It needs no embedding model,
so it works offline. A vector index can replace `score` later without
changing callers.
"""

from __future__ import annotations

import re

from app.models.db import MemoryItem

_WORD = re.compile(r"[a-z0-9]+")
_STOP = {"the", "a", "an", "and", "or", "to", "of", "in", "on", "is", "it", "my", "me", "i", "for", "with", "what", "how", "do", "you", "are"}


def _terms(text: str) -> set[str]:
    return {w for w in _WORD.findall(text.lower()) if w not in _STOP and len(w) > 1}


def score(query: str, item: MemoryItem) -> int:
    q = _terms(query)
    if not q:
        return 0
    haystack = _terms(item.content) | {t.lower() for t in (item.tags or [])}
    return len(q & haystack)


def relevant_memories(query: str, items: list[MemoryItem], limit: int) -> list[MemoryItem]:
    """Return items that share at least one term with the query, best first.
    Preferences are always included, even when no term matches."""
    scored = [(score(query, i), i) for i in items if not i.sensitive]
    matched = [i for s, i in sorted(scored, key=lambda p: (-p[0], p[1].created_at)) if s > 0]
    preferences = [i for i in items if i.kind == "preference" and not i.sensitive and i not in matched]
    return (matched + preferences)[:limit]
