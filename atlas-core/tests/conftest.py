"""Shared test fixtures.

Tests never call a real model. FakeBackend answers the HTTP calls that the
Claude, Ollama and OpenAI-compatible providers make, using httpx.MockTransport.
The database is a fresh SQLite file per test.
"""

from __future__ import annotations

import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import DEFAULT_PERMISSIONS, Settings
from app.main import create_app

TOKEN = "test-token-0123456789"
AUTH = {"Authorization": f"Bearer {TOKEN}"}
FAKE_CLAUDE_KEY = "sk-ant-test-not-a-real-key"
ALL_PERMISSIONS = (
    "chat,memory.read,memory.write,settings.write,tools.execute,voice,vision,gesture.control"
)


class FakeBackend:
    """Records every outgoing model call and returns canned replies."""

    def __init__(self) -> None:
        self.calls: list[dict] = []
        self.status_override: int | None = None
        self.raise_connect = False
        self.reply_text = "fake reply"

    def __call__(self, request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content) if request.content else {}
        self.calls.append({"path": request.url.path, "headers": dict(request.headers), "body": body})
        if self.raise_connect:
            raise httpx.ConnectError("refused", request=request)
        if self.status_override is not None:
            return httpx.Response(self.status_override, json={"error": "upstream detail that must not leak"})

        path = request.url.path
        if path == "/v1/messages":
            return httpx.Response(
                200,
                json={
                    "content": [{"type": "text", "text": self.reply_text}],
                    "usage": {"input_tokens": 11, "output_tokens": 7},
                },
            )
        if path == "/api/chat":
            return httpx.Response(
                200,
                json={
                    "message": {"role": "assistant", "content": self.reply_text},
                    "prompt_eval_count": 5,
                    "eval_count": 6,
                },
            )
        if path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name": "llama3"}, {"name": "mistral"}]})
        if path.endswith("/chat/completions"):
            return httpx.Response(
                200,
                json={
                    "choices": [{"message": {"role": "assistant", "content": self.reply_text}}],
                    "usage": {"prompt_tokens": 9, "completion_tokens": 4},
                },
            )
        if path.endswith("/models"):
            return httpx.Response(200, json={"data": [{"id": "local-model"}]})
        return httpx.Response(404, json={"error": "no such fake route"})


def make_settings(tmp_path, **overrides) -> Settings:
    base = dict(
        _env_file=None,
        database_url=f"sqlite:///{tmp_path}/test.db",
        api_token=TOKEN,
        default_provider="ollama",
        default_model="llama3",
        ollama_base_url="http://127.0.0.1:11434",
        anthropic_api_key=FAKE_CLAUDE_KEY,
        anthropic_model="claude-test-model",
        openai_compat_base_url="http://lmstudio.test/v1",
        openai_compat_model="local-model",
        permissions=DEFAULT_PERMISSIONS,
        rate_limit_per_minute=1000,
    )
    base.update(overrides)
    return Settings(**base)


@pytest.fixture
def backend() -> FakeBackend:
    return FakeBackend()


@pytest.fixture
def make_client(tmp_path, backend):
    """Factory: make_client(**settings_overrides) -> TestClient wired to the fake backend."""
    clients: list[TestClient] = []

    def _make(**overrides) -> TestClient:
        settings = make_settings(tmp_path, **overrides)
        app = create_app(settings, transport=httpx.MockTransport(backend))
        client = TestClient(app)
        clients.append(client)
        return client

    yield _make
    for c in clients:
        c.close()


@pytest.fixture
def client(make_client) -> TestClient:
    return make_client()


@pytest.fixture
def full_client(make_client) -> TestClient:
    """All permissions granted, for tests that exercise the gated routes."""
    return make_client(permissions=ALL_PERMISSIONS)
