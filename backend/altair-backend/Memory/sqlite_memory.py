"""
A.L.T.A.I.R — SQLite memory storage layer.

Handles all raw database operations for conversation and memory storage.
"""

import json
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)

_DB_PATH = Path(settings.SQLITE_PATH)
_DB_PATH.parent.mkdir(parents=True, exist_ok=True)

_SCHEMA = """
CREATE TABLE IF NOT EXISTS memory (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    content     TEXT    NOT NULL,
    session_id  TEXT,
    tags        TEXT    DEFAULT '[]',
    permanent   INTEGER DEFAULT 0,
    created_at  TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id  TEXT    NOT NULL,
    role        TEXT    NOT NULL,
    content     TEXT    NOT NULL,
    created_at  TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_memory_session    ON memory(session_id);
CREATE INDEX IF NOT EXISTS idx_conv_session      ON conversations(session_id);
"""


def _connect() -> sqlite3.Connection:
    """Open a database connection with row factory enabled."""
    conn = sqlite3.connect(str(_DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create tables if they don't exist."""
    with _connect() as conn:
        conn.executescript(_SCHEMA)
    logger.debug("SQLite database initialised at %s", _DB_PATH)


def insert_memory(
    content: str,
    session_id: Optional[str],
    tags: List[str],
    permanent: bool,
) -> int:
    """Insert a memory entry and return its ID."""
    with _connect() as conn:
        cur = conn.execute(
            "INSERT INTO memory (content, session_id, tags, permanent, created_at) VALUES (?, ?, ?, ?, ?)",
            (content, session_id, json.dumps(tags), int(permanent), datetime.utcnow().isoformat()),
        )
        return cur.lastrowid


def fetch_memory(
    session_id: Optional[str] = None,
    limit: int = 50,
) -> List[Dict[str, Any]]:
    """Fetch memory entries, optionally filtered by session."""
    with _connect() as conn:
        if session_id:
            rows = conn.execute(
                "SELECT * FROM memory WHERE session_id = ? ORDER BY id DESC LIMIT ?",
                (session_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM memory ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
    return [_row_to_dict(r) for r in rows]


def search_memory(query: str, session_id: Optional[str] = None, limit: int = 10) -> List[Dict[str, Any]]:
    """Simple full-text search using SQLite LIKE."""
    with _connect() as conn:
        if session_id:
            rows = conn.execute(
                "SELECT * FROM memory WHERE session_id = ? AND content LIKE ? ORDER BY id DESC LIMIT ?",
                (session_id, f"%{query}%", limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM memory WHERE content LIKE ? ORDER BY id DESC LIMIT ?",
                (f"%{query}%", limit),
            ).fetchall()
    return [_row_to_dict(r) for r in rows]


def insert_conversation(session_id: str, role: str, content: str) -> None:
    """Store a single conversation turn."""
    with _connect() as conn:
        conn.execute(
            "INSERT INTO conversations (session_id, role, content, created_at) VALUES (?, ?, ?, ?)",
            (session_id, role, content, datetime.utcnow().isoformat()),
        )


def fetch_conversation(session_id: str, limit: int = 40) -> List[Dict[str, Any]]:
    """Fetch the most recent conversation turns for a session."""
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM conversations WHERE session_id = ? ORDER BY id DESC LIMIT ?",
            (session_id, limit),
        ).fetchall()
    return list(reversed([_row_to_dict(r) for r in rows]))


def delete_session(session_id: str) -> int:
    """Delete all memory and conversation entries for a session. Returns deleted row count."""
    with _connect() as conn:
        c1 = conn.execute("DELETE FROM memory WHERE session_id = ?", (session_id,)).rowcount
        c2 = conn.execute("DELETE FROM conversations WHERE session_id = ?", (session_id,)).rowcount
    return c1 + c2


def _row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    if "tags" in d and isinstance(d["tags"], str):
        try:
            d["tags"] = json.loads(d["tags"])
        except Exception:
            d["tags"] = []
    if "permanent" in d:
        d["permanent"] = bool(d["permanent"])
    return d


# Initialise on import
init_db()
