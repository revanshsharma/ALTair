"""
A.L.T.A.I.R — Geolocation.

IP/hostname geolocation using the free ip-api.com JSON endpoint.
No API key required for low-volume use.
"""

from typing import Any, Dict

import httpx

from core.logger import get_logger

logger = get_logger(__name__)


class GeoLookup:
    """Geolocate an IP address or hostname via ip-api.com."""

    def __init__(self) -> None:
        self._client = httpx.AsyncClient(timeout=10)

    async def lookup(self, target: str) -> Dict[str, Any]:
        """
        Return geolocation data for an IP address or hostname.

        Returns:
            Dict with country, region, city, lat/lon, ISP, etc.
        """
        url = f"http://ip-api.com/json/{target}?fields=status,message,country,regionName,city,zip,lat,lon,isp,org,as,query"
        try:
            resp = await self._client.get(url)
            resp.raise_for_status()
            data = resp.json()
            if data.get("status") == "fail":
                return {"error": data.get("message", "Lookup failed"), "target": target}
            return data
        except Exception as exc:
            logger.error("Geolocation lookup failed for %s: %s", target, exc)
            return {"error": str(exc), "target": target}
