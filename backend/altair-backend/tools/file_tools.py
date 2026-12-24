"""
A.L.T.A.I.R — File Tools.

Safe async file operations within the allowed data directory.
Paths outside the allowed root are rejected.
"""

import asyncio
from pathlib import Path
from typing import List, Optional

from core.config import BASE_DIR
from core.logger import get_logger
from security.validator import is_safe_path

logger = get_logger(__name__)

_ALLOWED_ROOT = BASE_DIR / "data"


class FileTools:
    """Sandboxed async file read/write utilities."""

    async def read(self, relative_path: str) -> str:
        """Read a file from the allowed data directory."""
        path = self._resolve(relative_path)
        return await asyncio.to_thread(path.read_text, encoding="utf-8")

    async def write(self, relative_path: str, content: str) -> None:
        """Write content to a file in the allowed data directory."""
        path = self._resolve(relative_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        await asyncio.to_thread(path.write_text, content, encoding="utf-8")

    async def list_dir(self, relative_path: str = "") -> List[str]:
        """List files in a directory under the allowed data root."""
        path = self._resolve(relative_path) if relative_path else _ALLOWED_ROOT
        if not path.is_dir():
            raise ValueError(f"Not a directory: {relative_path}")
        return [str(p.relative_to(_ALLOWED_ROOT)) for p in path.iterdir()]

    async def delete(self, relative_path: str) -> None:
        """Delete a file from the allowed data directory."""
        path = self._resolve(relative_path)
        if path.is_file():
            await asyncio.to_thread(path.unlink)

    def _resolve(self, relative_path: str) -> Path:
        """Resolve and validate a path within the allowed root."""
        path = (_ALLOWED_ROOT / relative_path).resolve()
        if not str(path).startswith(str(_ALLOWED_ROOT)):
            raise ValueError(f"Path traversal blocked: {relative_path}")
        return path
