"""
A.L.T.A.I.R — OSINT Search Engine.

Wraps web search APIs. Uses DuckDuckGo HTML scraping by default
(no API key required). Swap for SerpAPI, Brave, or Google Custom Search as needed.
"""

import asyncio
from typing import Any, Dict, List

import httpx
from bs4 import BeautifulSoup

from core.logger import get_logger

logger = get_logger(__name__)

_DDG_URL = "https://html.duckduckgo.com/html/"


class SearchEngine:
    """Keyword search engine backed by DuckDuckGo HTML endpoint."""

    def __init__(self) -> None:
        self._client = httpx.AsyncClient(
            timeout=15,
            headers={"User-Agent": "Mozilla/5.0 (compatible; ALTair/1.0)"},
        )

    async def search(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """
        Search DuckDuckGo and return up to `limit` results.

        Returns:
            List of {"title": str, "url": str, "snippet": str} dicts.
        """
        try:
            resp = await self._client.post(_DDG_URL, data={"q": query, "b": ""})
            resp.raise_for_status()
            return self._parse_results(resp.text, limit)
        except Exception as exc:
            logger.error("Search failed: %s", exc)
            return []

    def _parse_results(self, html: str, limit: int) -> List[Dict[str, Any]]:
        soup = BeautifulSoup(html, "html.parser")
        results = []
        for result in soup.select(".result")[:limit]:
            title_el = result.select_one(".result__title a")
            snippet_el = result.select_one(".result__snippet")
            if title_el:
                results.append({
                    "title": title_el.get_text(strip=True),
                    "url": title_el.get("href", ""),
                    "snippet": snippet_el.get_text(strip=True) if snippet_el else "",
                })
        return results
