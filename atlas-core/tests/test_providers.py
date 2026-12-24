import httpx
import pytest

from app.core.errors import AtlasError
from app.config import Settings
from app.intelligence.base import ProviderNotConfigured, ProviderNotImplemented
from app.intelligence.provider_manager import ProviderManager
from tests.conftest import FAKE_CLAUDE_KEY, FakeBackend, make_settings


@pytest.fixture
def manager(tmp_path, backend):
    return ProviderManager(make_settings(tmp_path), transport=httpx.MockTransport(backend))


def test_registry_lists_all_four_providers(manager):
    assert manager.names == ["claude", "ollama", "openai_compatible", "atlas_custom"]


def test_unknown_provider_raises_422(manager):
    with pytest.raises(AtlasError) as exc:
        manager.get("nope")
    assert exc.value.status == 422
    assert exc.value.code == "unknown_provider"


def test_ollama_lists_models(manager):
    assert manager.get("ollama").list_models() == ["llama3", "mistral"]


def test_openai_compatible_lists_models(manager):
    assert manager.get("openai_compatible").list_models() == ["local-model"]


def test_claude_is_configured_only_with_key_and_model(tmp_path, backend):
    full = ProviderManager(make_settings(tmp_path), transport=httpx.MockTransport(backend))
    assert full.get("claude").info().configured is True
    no_key = ProviderManager(make_settings(tmp_path, anthropic_api_key=""), transport=httpx.MockTransport(backend))
    assert no_key.get("claude").info().configured is False
    no_model = ProviderManager(make_settings(tmp_path, anthropic_model=""), transport=httpx.MockTransport(backend))
    assert no_model.get("claude").info().configured is False


def test_status_never_contains_the_key(manager):
    dumped = repr([p.__dict__ for p in manager.status()])
    assert FAKE_CLAUDE_KEY not in dumped


def test_claude_without_key_raises_before_any_network_call(tmp_path):
    backend = FakeBackend()
    m = ProviderManager(make_settings(tmp_path, anthropic_api_key=""), transport=httpx.MockTransport(backend))
    with pytest.raises(ProviderNotConfigured):
        m.get("claude").chat("sys", [{"role": "user", "content": "hi"}])
    assert backend.calls == []


def test_custom_stub_never_answers(manager):
    stub = manager.get("atlas_custom")
    assert stub.is_configured() is False
    with pytest.raises(ProviderNotImplemented):
        stub.chat("sys", [{"role": "user", "content": "hi"}])


def test_settings_defaults_keep_tools_and_gesture_off():
    s = Settings(_env_file=None)
    granted = s.granted_permissions()
    assert "tools.execute" not in granted
    assert "gesture.control" not in granted
    assert "vision" not in granted
    assert "voice" not in granted
    assert "training.export" not in granted


def test_unknown_permission_names_are_ignored(tmp_path):
    s = make_settings(tmp_path, permissions="chat, made.up ,memory.read")
    assert s.granted_permissions() == {"chat", "memory.read"}
