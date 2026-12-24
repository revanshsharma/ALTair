"""
A.L.T.A.I.R — Profile Lookup.

Aggregates public profile information from multiple sources.
"""

from typing import Any, Dict, List

from Osint.search_engine import SearchEngine
from Osint.web_lookup import WebLookup
from core.logger import get_logger

logger = get_logger(__name__)


class ProfileLookup:
    """Multi-source public profile aggregator."""

    def __init__(self) -> None:
        self._search = SearchEngine()
        self._web = WebLookup()

    async def lookup(self, identifier: str) -> Dict[str, Any]:
        """
        Aggregate public information about a person, username, or entity.

        Returns a dict with search results and web page excerpts.
        """
        logger.info("Profile lookup: %s", identifier)

        search_results = await self._search.search(f'"{identifier}" site:linkedin.com OR site:github.com OR site:twitter.com', limit=5)

        platforms: List[str] = ["github", "twitter", "linkedin"]
        profiles: Dict[str, Any] = {}
        for platform in platforms:
            try:
                result = await self._web.lookup(identifier, platform=platform)
                profiles[platform] = result
            except Exception as exc:
                profiles[platform] = {"error": str(exc)}

        return {
            "identifier": identifier,
            "search_results": search_results,
            "profiles": profiles,
        }
