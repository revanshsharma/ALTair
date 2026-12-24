"""
A.L.T.A.I.R — Web Lookup / Profile Lookup.

Fetches and parses web pages for basic entity intelligence gathering.
"""

from typing import Any, Dict

import httpx
from bs4 import BeautifulSoup

from core.logger import get_logger

logger = get_logger(__name__)


class WebLookup:
    """Fetches and extracts readable content from a URL or identifier."""

    def __init__(self) -> None:
        self._client = httpx.AsyncClient(
            timeout=15,
            follow_redirects=True,
            headers={"User-Agent": "Mozilla/5.0 (compatible; ALTair/1.0)"},
        )

    async def lookup(self, identifier: str, platform: str = "general") -> Dict[str, Any]:
        """
        Look up an identifier (username, URL, email) on the web.

        Returns a dict with page title, URL, and extracted text excerpt.
        """
        url = self._resolve_url(identifier, platform)
        try:
            resp = await self._client.get(url)
            resp.raise_for_status()
            return self._extract(url, resp.text)
        except Exception as exc:
            logger.warning("Web lookup failed for %s: %s", identifier, exc)
            return {"url": url, "error": str(exc)}

    def _resolve_url(self, identifier: str, platform: str) -> str:
        """Map an identifier to a URL based on the platform hint."""
        if identifier.startswith("http"):
            return identifier
        platform_map = {
            "twitter": f"https://twitter.com/{identifier}",
            "github": f"https://github.com/{identifier}",
            "linkedin": f"https://linkedin.com/in/{identifier}",
            "reddit": f"https://reddit.com/user/{identifier}",
            "general": f"https://www.google.com/search?q={identifier}",
        }
        return platform_map.get(platform, f"https://www.google.com/search?q={identifier}")

    def _extract(self, url: str, html: str) -> Dict[str, Any]:
        soup = BeautifulSoup(html, "html.parser")
        title = soup.title.string.strip() if soup.title else ""
        paragraphs = [p.get_text(strip=True) for p in soup.find_all("p") if len(p.get_text(strip=True)) > 40]
        excerpt = " ".join(paragraphs[:3])[:600]
        return {"url": url, "title": title, "excerpt": excerpt}
