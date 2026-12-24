"""
A.L.T.A.I.R — Browser Tools.

Opens URLs, performs web searches, and fetches page content
without requiring a GUI browser session.
"""

import asyncio
import webbrowser
from typing import Optional

import httpx
from bs4 import BeautifulSoup

from core.logger import get_logger

logger = get_logger(__name__)


class BrowserTools:
    """Web browsing utilities for A.L.T.A.I.R."""

    def __init__(self) -> None:
        self._client = httpx.AsyncClient(
            timeout=15,
            follow_redirects=True,
            headers={"User-Agent": "Mozilla/5.0 (compatible; ALTair/1.0)"},
        )

    async def open(self, url: str) -> str:
        """Open a URL in the system default browser."""
        if not url.startswith(("http://", "https://")):
            url = "https://" + url
        await asyncio.to_thread(webbrowser.open, url)
        return f"Opened: {url}"

    async def fetch_text(self, url: str) -> str:
        """Fetch a URL and return extracted readable text."""
        resp = await self._client.get(url)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        paragraphs = [p.get_text(strip=True) for p in soup.find_all("p") if len(p.get_text()) > 30]
        return "\n".join(paragraphs[:20])

    async def fetch_title(self, url: str) -> Optional[str]:
        """Fetch just the page title of a URL."""
        resp = await self._client.get(url)
        soup = BeautifulSoup(resp.text, "html.parser")
        return soup.title.string.strip() if soup.title else None
