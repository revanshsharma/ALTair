"""
OSINT routes.

POST /osint/search    — Web search query.
POST /osint/lookup    — Profile / entity lookup.
POST /osint/geo       — IP / hostname geolocation.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.logger import get_logger
from Osint.search_engine import SearchEngine
from Osint.web_lookup import WebLookup
from Osint.geolocation import GeoLookup

logger = get_logger(__name__)
router = APIRouter()

_search = SearchEngine()
_web = WebLookup()
_geo = GeoLookup()


class SearchRequest(BaseModel):
    query: str
    limit: int = 5


class ProfileRequest(BaseModel):
    identifier: str
    platform: str = "general"


class GeoRequest(BaseModel):
    target: str


@router.post("/search")
async def osint_search(request: SearchRequest) -> dict:
    """Run a web search and return summarised results."""
    try:
        results = await _search.search(request.query, limit=request.limit)
        return {"query": request.query, "results": results}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/lookup")
async def profile_lookup(request: ProfileRequest) -> dict:
    """Look up a username, email, or entity across the web."""
    try:
        result = await _web.lookup(request.identifier, platform=request.platform)
        return {"identifier": request.identifier, "platform": request.platform, "result": result}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/geo")
async def geolocate(request: GeoRequest) -> dict:
    """Geolocate an IP address or hostname."""
    try:
        result = await _geo.lookup(request.target)
        return {"target": request.target, "location": result}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
