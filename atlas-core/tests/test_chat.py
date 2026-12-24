from app.models.db import ChatMessage
from tests.conftest import AUTH, FAKE_CLAUDE_KEY, TOKEN


def _count_messages(client) -> int:
    with client.app.state.session_factory() as db:
        return len(db.query(ChatMessage).all())


def test_chat_default_provider_is_ollama(client, backend):
    backend.reply_text = "hello from the local model"
    r = client.post("/v1/chat", json={"message": "hi there"}, headers=AUTH)
    assert r.status_code == 200
    body = r.json()
    assert body["reply"] == "hello from the local model"
    assert body["provider"] == "ollama"
    assert body["model"] == "llama3"
    assert body["session_id"] == "default"
    assert body["system_prompt_version"]
    assert backend.calls[-1]["path"] == "/api/chat"


def test_chat_keeps_history_within_session(client, backend):
    client.post("/v1/chat", json={"message": "first question", "session_id": "s1"}, headers=AUTH)
    backend.reply_text = "second answer"
    client.post("/v1/chat", json={"message": "second question", "session_id": "s1"}, headers=AUTH)
    sent = backend.calls[-1]["body"]["messages"]
    contents = [m["content"] for m in sent]
    assert "first question" in contents
    assert sent[-1] == {"role": "user", "content": "second question"}


def test_sessions_are_separate(client, backend):
    client.post("/v1/chat", json={"message": "secret of session a", "session_id": "a"}, headers=AUTH)
    client.post("/v1/chat", json={"message": "hello b", "session_id": "b"}, headers=AUTH)
    sent = backend.calls[-1]["body"]["messages"]
    assert all("secret of session a" not in m["content"] for m in sent)


def test_claude_sends_key_in_header_and_never_returns_it(client, backend):
    backend.reply_text = "answer from claude"
    r = client.post("/v1/chat", json={"message": "hi", "provider": "claude"}, headers=AUTH)
    assert r.status_code == 200
    body = r.json()
    assert body["provider"] == "claude"
    assert body["model"] == "claude-test-model"
    assert body["input_tokens"] == 11
    assert body["output_tokens"] == 7
    call = backend.calls[-1]
    assert call["path"] == "/v1/messages"
    assert call["headers"]["x-api-key"] == FAKE_CLAUDE_KEY
    assert call["headers"]["anthropic-version"] == "2023-06-01"
    assert call["body"]["model"] == "claude-test-model"
    assert FAKE_CLAUDE_KEY not in r.text
    assert TOKEN not in r.text


def test_claude_without_key_fails_clearly_and_makes_no_call(make_client, backend):
    client = make_client(anthropic_api_key="")
    r = client.post("/v1/chat", json={"message": "hi", "provider": "claude"}, headers=AUTH)
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "provider_not_configured"
    assert backend.calls == []


def test_claude_without_model_fails_clearly(make_client, backend):
    client = make_client(anthropic_model="")
    r = client.post("/v1/chat", json={"message": "hi", "provider": "claude"}, headers=AUTH)
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "provider_not_configured"
    assert backend.calls == []


def test_unreachable_ollama_gives_502_without_internal_details(client, backend):
    backend.raise_connect = True
    r = client.post("/v1/chat", json={"message": "hi"}, headers=AUTH)
    assert r.status_code == 502
    body = r.json()
    assert body["error"]["code"] == "provider_unavailable"
    assert "127.0.0.1" not in r.text
    assert "refused" not in r.text


def test_upstream_error_text_is_not_leaked(client, backend):
    backend.status_override = 500
    r = client.post("/v1/chat", json={"message": "hi", "provider": "claude"}, headers=AUTH)
    assert r.status_code == 502
    assert "upstream detail" not in r.text
    assert FAKE_CLAUDE_KEY not in r.text


def test_failed_chat_stores_nothing(client, backend):
    backend.raise_connect = True
    client.post("/v1/chat", json={"message": "hi"}, headers=AUTH)
    assert _count_messages(client) == 0


def test_successful_chat_stores_both_turns(client):
    client.post("/v1/chat", json={"message": "hi"}, headers=AUTH)
    assert _count_messages(client) == 2


def test_openai_compatible_provider(client, backend):
    backend.reply_text = "answer from lm studio"
    r = client.post("/v1/chat", json={"message": "hi", "provider": "openai_compatible"}, headers=AUTH)
    assert r.status_code == 200
    body = r.json()
    assert body["reply"] == "answer from lm studio"
    assert body["provider"] == "openai_compatible"
    assert backend.calls[-1]["path"] == "/v1/chat/completions"
    assert "authorization" not in backend.calls[-1]["headers"]


def test_custom_atlas_model_is_an_honest_stub(client, backend):
    r = client.post("/v1/chat", json={"message": "hi", "provider": "atlas_custom"}, headers=AUTH)
    assert r.status_code == 501
    assert r.json()["error"]["code"] == "provider_not_implemented"
    assert backend.calls == []


def test_unknown_provider_is_rejected(client):
    r = client.post("/v1/chat", json={"message": "hi", "provider": "gpt-x"}, headers=AUTH)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "invalid_input"


def test_stored_model_applies_only_to_its_provider(client, backend):
    client.put("/v1/settings", json={"active_provider": "ollama", "active_model": "mistral"}, headers=AUTH)
    client.post("/v1/chat", json={"message": "hi"}, headers=AUTH)
    assert backend.calls[-1]["body"]["model"] == "mistral"
    client.post("/v1/chat", json={"message": "hi", "provider": "claude"}, headers=AUTH)
    assert backend.calls[-1]["body"]["model"] == "claude-test-model"


def test_empty_message_is_rejected(client):
    r = client.post("/v1/chat", json={"message": ""}, headers=AUTH)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "invalid_input"


def test_message_over_limit_is_rejected(client):
    r = client.post("/v1/chat", json={"message": "a" * 8001}, headers=AUTH)
    assert r.status_code == 422


def test_bad_session_id_is_rejected(client):
    r = client.post("/v1/chat", json={"message": "hi", "session_id": "bad session!"}, headers=AUTH)
    assert r.status_code == 422


def test_unknown_field_is_rejected(client):
    r = client.post("/v1/chat", json={"message": "hi", "permissions": "tools.execute"}, headers=AUTH)
    assert r.status_code == 422


def test_malformed_json_is_rejected(client):
    r = client.post("/v1/chat", content=b"{not json", headers={**AUTH, "content-type": "application/json"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "invalid_input"


def test_chat_needs_chat_permission(make_client):
    client = make_client(permissions="memory.read")
    r = client.post("/v1/chat", json={"message": "hi"}, headers=AUTH)
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "permission_denied"


def test_unknown_agent_is_404(client):
    r = client.post("/v1/chat", json={"message": "hi", "agent_id": "00000000-0000-0000-0000-000000000000"}, headers=AUTH)
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "agent_not_found"
