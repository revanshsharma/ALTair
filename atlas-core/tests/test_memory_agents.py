from app.models.db import AuditLog
from tests.conftest import AUTH


def _create(client, **body):
    payload = {"kind": "note", "content": "a note"}
    payload.update(body)
    return client.post("/v1/memory", json=payload, headers=AUTH)


def test_create_list_update_delete_memory(client):
    r = _create(client, kind="preference", content="I like green tea", tags=["Drinks"])
    assert r.status_code == 201
    item = r.json()
    assert item["tags"] == ["drinks"]
    item_id = item["id"]

    listed = client.get("/v1/memory", headers=AUTH).json()
    assert any(i["id"] == item_id for i in listed)

    r = client.put(f"/v1/memory/{item_id}", json={"content": "I like oolong tea"}, headers=AUTH)
    assert r.status_code == 200
    assert r.json()["content"] == "I like oolong tea"

    r = client.delete(f"/v1/memory/{item_id}", headers=AUTH)
    assert r.status_code == 204
    assert client.delete(f"/v1/memory/{item_id}", headers=AUTH).status_code == 404
    listed = client.get("/v1/memory", headers=AUTH).json()
    assert all(i["id"] != item_id for i in listed)


def test_update_missing_item_is_404(client):
    r = client.put("/v1/memory/does-not-exist", json={"content": "x"}, headers=AUTH)
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"


def test_memory_content_over_limit_is_rejected(client):
    r = _create(client, content="x" * 2001)
    assert r.status_code == 422


def test_memory_kind_must_be_known(client):
    r = _create(client, kind="secret-stuff")
    assert r.status_code == 422


def test_saved_preference_reaches_the_model(client, backend):
    _create(client, kind="preference", content="I like green tea")
    r = client.post("/v1/chat", json={"message": "what tea should I buy"}, headers=AUTH)
    assert r.json()["memory_used"] >= 1
    system = backend.calls[-1]["body"]["messages"][0]["content"]
    assert "green tea" in system


def test_sensitive_memory_is_never_sent_to_the_model(client, backend):
    _create(client, kind="fact", content="the safe code is 4321", sensitive=True)
    client.post("/v1/chat", json={"message": "what is the safe code"}, headers=AUTH)
    system = backend.calls[-1]["body"]["messages"][0]["content"]
    assert "4321" not in system


def test_memory_writes_are_audited(client):
    _create(client, content="audited note")
    with client.app.state.session_factory() as db:
        actions = [row.action for row in db.query(AuditLog).all()]
    assert "memory.create" in actions


def test_memory_write_needs_permission(make_client):
    client = make_client(permissions="chat,memory.read")
    assert _create(client).status_code == 403
    assert client.get("/v1/memory", headers=AUTH).status_code == 200


def test_memory_read_needs_permission(make_client):
    client = make_client(permissions="chat")
    assert client.get("/v1/memory", headers=AUTH).status_code == 403


def test_memory_not_used_without_read_permission(make_client, backend):
    client = make_client(permissions="chat,memory.write")
    _create(client, kind="preference", content="I like green tea")
    r = client.post("/v1/chat", json={"message": "what tea should I buy"}, headers=AUTH)
    assert r.json()["memory_used"] == 0
    system = backend.calls[-1]["body"]["messages"][0]["content"]
    assert "green tea" not in system


def test_agent_create_list_and_use(client, backend):
    r = client.post(
        "/v1/agents",
        json={"name": "Coach", "system_prompt": "Be a fitness coach.", "provider": "ollama", "model": "llama3"},
        headers=AUTH,
    )
    assert r.status_code == 201
    agent_id = r.json()["id"]
    assert any(a["name"] == "Coach" for a in client.get("/v1/agents", headers=AUTH).json())

    client.post("/v1/chat", json={"message": "train me", "agent_id": agent_id}, headers=AUTH)
    system = backend.calls[-1]["body"]["messages"][0]["content"]
    assert "Be a fitness coach." in system


def test_duplicate_agent_name_is_409(client):
    body = {"name": "Twin", "system_prompt": "one"}
    assert client.post("/v1/agents", json=body, headers=AUTH).status_code == 201
    r = client.post("/v1/agents", json=body, headers=AUTH)
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "conflict"


def test_disabled_agent_cannot_be_used(client):
    r = client.post("/v1/agents", json={"name": "Off", "enabled": False}, headers=AUTH)
    agent_id = r.json()["id"]
    r = client.post("/v1/chat", json={"message": "hi", "agent_id": agent_id}, headers=AUTH)
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "agent_not_found"


def test_agent_create_needs_settings_write(make_client):
    client = make_client(permissions="chat")
    r = client.post("/v1/agents", json={"name": "Nope"}, headers=AUTH)
    assert r.status_code == 403
