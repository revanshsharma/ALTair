import base64

from tests.conftest import AUTH, FAKE_CLAUDE_KEY, TOKEN

# ---- settings ----


def test_get_settings_shape_and_no_secrets(client):
    r = client.get("/v1/settings", headers=AUTH)
    assert r.status_code == 200
    body = r.json()
    assert body["active_provider"] == "ollama"
    assert body["active_model"] == "llama3"
    names = {p["name"] for p in body["providers"]}
    assert names == {"claude", "ollama", "openai_compatible", "atlas_custom"}
    assert "chat" in body["permissions"]
    assert body["collect_training_candidates"] is False
    assert FAKE_CLAUDE_KEY not in r.text
    assert TOKEN not in r.text


def test_put_settings_switches_provider(client):
    r = client.put("/v1/settings", json={"active_provider": "claude"}, headers=AUTH)
    assert r.status_code == 200
    assert r.json()["active_provider"] == "claude"
    assert r.json()["active_model"] == "claude-test-model"


def test_settings_change_survives_a_restart(make_client):
    first = make_client()
    first.put("/v1/settings", json={"active_provider": "openai_compatible", "active_model": "local-model"}, headers=AUTH)
    second = make_client()  # same database file, new app instance
    body = second.get("/v1/settings", headers=AUTH).json()
    assert body["active_provider"] == "openai_compatible"
    assert body["active_model"] == "local-model"


def test_put_settings_rejects_unknown_provider(client):
    r = client.put("/v1/settings", json={"active_provider": "gpt-x"}, headers=AUTH)
    assert r.status_code == 422


def test_put_settings_cannot_change_permissions(client):
    r = client.put("/v1/settings", json={"permissions": "chat,tools.execute"}, headers=AUTH)
    assert r.status_code == 422


def test_put_settings_cannot_switch_training_collection(client):
    r = client.put("/v1/settings", json={"collect_training_candidates": True}, headers=AUTH)
    assert r.status_code == 422


def test_put_settings_needs_permission(make_client):
    client = make_client(permissions="chat")
    r = client.put("/v1/settings", json={"active_provider": "claude"}, headers=AUTH)
    assert r.status_code == 403


def test_claude_reported_unconfigured_without_model(make_client):
    client = make_client(anthropic_model="")
    body = client.get("/v1/settings", headers=AUTH).json()
    claude = next(p for p in body["providers"] if p["name"] == "claude")
    assert claude["configured"] is False


# ---- tools ----


def test_tools_are_off_by_default(client):
    assert client.get("/v1/tools", headers=AUTH).status_code == 403
    r = client.post("/v1/tools/execute", json={"tool": "clock.now"}, headers=AUTH)
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "permission_denied"


def test_granted_tool_runs(full_client):
    r = full_client.post("/v1/tools/execute", json={"tool": "clock.now"}, headers=AUTH)
    assert r.status_code == 200
    assert r.json()["tool"] == "clock.now"
    assert "utc" in r.json()["result"]


def test_system_info_tool(full_client):
    r = full_client.post("/v1/tools/execute", json={"tool": "system.info"}, headers=AUTH)
    assert r.status_code == 200
    assert "platform" in r.json()["result"]


def test_unknown_tool_is_404(full_client):
    r = full_client.post("/v1/tools/execute", json={"tool": "shell.run"}, headers=AUTH)
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "tool_not_found"


def test_bad_tool_name_is_422(full_client):
    r = full_client.post("/v1/tools/execute", json={"tool": "rm -rf /"}, headers=AUTH)
    assert r.status_code == 422


def test_oversized_tool_arguments_are_422(full_client):
    r = full_client.post("/v1/tools/execute", json={"tool": "clock.now", "arguments": {"x": "a" * 5000}}, headers=AUTH)
    assert r.status_code == 422


def test_tool_list_when_granted(full_client):
    r = full_client.get("/v1/tools", headers=AUTH)
    assert r.status_code == 200
    names = {t["name"] for t in r.json()["tools"]}
    assert names == {"clock.now", "system.info"}


# ---- voice ----


def test_voice_text_needs_permission(client):
    r = client.post("/v1/voice", json={"text": "hello"}, headers=AUTH)
    assert r.status_code == 403


def test_voice_text_returns_a_reply(full_client):
    r = full_client.post("/v1/voice", json={"text": "hello"}, headers=AUTH)
    assert r.status_code == 200
    assert r.json()["reply"] == "fake reply"
    assert r.json()["audio_base64"] is None


def test_voice_audio_is_honestly_not_configured(full_client):
    r = full_client.post("/v1/voice", json={"audio_base64": "aGVsbG8="}, headers=AUTH)
    assert r.status_code == 501
    assert r.json()["error"]["code"] == "speech_to_text_not_configured"


def test_voice_needs_text_or_audio(full_client):
    r = full_client.post("/v1/voice", json={}, headers=AUTH)
    assert r.status_code == 422


def test_voice_speak_reply_says_not_set_up(full_client):
    r = full_client.post("/v1/voice", json={"text": "hi", "speak_reply": True}, headers=AUTH)
    assert r.status_code == 200
    assert "speech_note" in r.json()


# ---- vision ----


def test_vision_needs_permission(client):
    r = client.post("/v1/vision", json={"image_base64": "aGVsbG8="}, headers=AUTH)
    assert r.status_code == 403


def test_vision_rejects_bad_base64(full_client):
    r = full_client.post("/v1/vision", json={"image_base64": "!!!!abcd"}, headers=AUTH)
    assert r.status_code == 422


def test_vision_valid_image_is_honestly_not_configured(full_client):
    image = base64.b64encode(b"\x89PNG fake bytes").decode()
    r = full_client.post("/v1/vision", json={"image_base64": image}, headers=AUTH)
    assert r.status_code == 501
    assert r.json()["error"]["code"] == "vision_not_configured"


def test_vision_rejects_images_over_4mb(full_client):
    big = "A" * 5_400_000  # decodes to about 4.05 MB
    r = full_client.post("/v1/vision", json={"image_base64": big}, headers=AUTH)
    assert r.status_code == 422


# ---- gesture ----


def test_gesture_needs_permission(client):
    r = client.post("/v1/gesture", json={"gesture": "pinch_click", "confidence": 0.9}, headers=AUTH)
    assert r.status_code == 403


def test_gesture_granted_still_has_no_actuator(full_client):
    r = full_client.post("/v1/gesture", json={"gesture": "pinch_click", "confidence": 0.9}, headers=AUTH)
    assert r.status_code == 501
    assert r.json()["error"]["code"] == "gesture_actuator_not_configured"


def test_gesture_rejects_unknown_name(full_client):
    r = full_client.post("/v1/gesture", json={"gesture": "delete_all", "confidence": 0.9}, headers=AUTH)
    assert r.status_code == 422


def test_gesture_rejects_confidence_out_of_range(full_client):
    r = full_client.post("/v1/gesture", json={"gesture": "open_palm", "confidence": 1.5}, headers=AUTH)
    assert r.status_code == 422
