"""Small client for Atlas Core, for use by the existing ALTair code.

This file is new and standalone. It does not change any existing ALTair file.
Configuration comes from environment variables, never from the source:

    ATLAS_CORE_URL    e.g. http://127.0.0.1:8080
    ATLAS_CORE_TOKEN  the access token configured on the Atlas Core server

Usage example:

    from atlas_core_client import AtlasCoreClient
    client = AtlasCoreClient.from_env()
    print(client.chat("What tea should I buy?")["reply"])
"""

from __future__ import annotations

import os
from typing import Any

import httpx


class AtlasCoreError(RuntimeError):
    """Raised with a short, safe message. Never contains the token."""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(f"{status} {code}: {message}")
        self.status = status
        self.code = code
        self.message = message


class AtlasCoreClient:
    def __init__(
        self,
        base_url: str,
        token: str,
        *,
        timeout: float = 90.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        if not base_url:
            raise ValueError("ATLAS_CORE_URL is not set")
        if not token:
            raise ValueError("ATLAS_CORE_TOKEN is not set")
        self._http = httpx.Client(
            base_url=base_url.rstrip("/") + "/v1",
            headers={"Authorization": f"Bearer {token}"},
            timeout=timeout,
            transport=transport,
        )

    @classmethod
    def from_env(cls) -> "AtlasCoreClient":
        return cls(os.environ.get("ATLAS_CORE_URL", ""), os.environ.get("ATLAS_CORE_TOKEN", ""))

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> "AtlasCoreClient":
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()

    # ---- helpers ----

    def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        try:
            response = self._http.request(method, path, **kwargs)
        except httpx.HTTPError:
            raise AtlasCoreError(0, "unreachable", "Atlas Core could not be reached.") from None
        if response.status_code == 204:
            return None
        try:
            body = response.json()
        except ValueError:
            body = {}
        if response.status_code >= 400:
            error = body.get("error", {}) if isinstance(body, dict) else {}
            raise AtlasCoreError(
                response.status_code,
                error.get("code", "http_error"),
                error.get("message", "Request failed."),
            )
        return body

    # ---- old ALTair call -> new call ----

    def health(self) -> dict:
        """Old: GET /system/status (and GET /). New: GET /v1/health (no token needed)."""
        return self._request("GET", "/health")

    def chat(
        self,
        message: str,
        *,
        session_id: str = "default",
        provider: str | None = None,
        model: str | None = None,
        use_memory: bool = True,
        agent_id: str | None = None,
    ) -> dict:
        """Old: POST /chat and POST /llm/generate. New: POST /v1/chat."""
        payload: dict[str, Any] = {"message": message, "session_id": session_id, "use_memory": use_memory}
        if provider:
            payload["provider"] = provider
        if model:
            payload["model"] = model
        if agent_id:
            payload["agent_id"] = agent_id
        return self._request("POST", "/chat", json=payload)

    def list_memory(self, *, session_id: str | None = None, kind: str | None = None, limit: int = 50) -> list:
        """Old: GET /memory/history. New: GET /v1/memory."""
        params: dict[str, Any] = {"limit": limit}
        if session_id:
            params["session_id"] = session_id
        if kind:
            params["kind"] = kind
        return self._request("GET", "/memory", params=params)

    def remember(self, content: str, *, kind: str = "note", session_id: str | None = None, tags: list[str] | None = None, sensitive: bool = False) -> dict:
        """Old: POST /memory/store. New: POST /v1/memory."""
        payload: dict[str, Any] = {"content": content, "kind": kind, "sensitive": sensitive}
        if session_id:
            payload["session_id"] = session_id
        if tags:
            payload["tags"] = tags
        return self._request("POST", "/memory", json=payload)

    def forget(self, memory_id: str) -> None:
        """Old: DELETE /memory/{session_id} (whole session). New: DELETE /v1/memory/{id} (one item)."""
        self._request("DELETE", f"/memory/{memory_id}")

    def settings(self) -> dict:
        """Old: GET /llm/models. New: GET /v1/settings (providers and active choice)."""
        return self._request("GET", "/settings")

    def switch_provider(self, provider: str, model: str | None = None) -> dict:
        """Old: POST /llm/switch. New: PUT /v1/settings."""
        payload: dict[str, Any] = {"active_provider": provider}
        if model:
            payload["active_model"] = model
        return self._request("PUT", "/settings", json=payload)

    def voice_text(self, text: str, *, session_id: str = "default") -> dict:
        """Old: POST /voice/process (text part only). New: POST /v1/voice with text. Needs the voice permission."""
        return self._request("POST", "/voice", json={"text": text, "session_id": session_id})
