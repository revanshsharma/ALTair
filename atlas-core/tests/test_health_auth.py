from tests.conftest import AUTH, FAKE_CLAUDE_KEY, TOKEN


def test_health_is_open_and_reports_database(client):
    r = client.get("/v1/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["version"] == "0.1.0"


def test_health_leaks_no_secrets(client):
    text = client.get("/v1/health").text
    assert TOKEN not in text
    assert FAKE_CLAUDE_KEY not in text


def test_protected_route_without_token_is_401(client):
    r = client.get("/v1/settings")
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "unauthorized"


def test_wrong_token_is_401_and_not_echoed(client):
    r = client.get("/v1/settings", headers={"Authorization": "Bearer not-the-token"})
    assert r.status_code == 401
    assert "not-the-token" not in r.text


def test_scheme_is_case_insensitive(client):
    r = client.get("/v1/settings", headers={"Authorization": f"bearer {TOKEN}"})
    assert r.status_code == 200


def test_token_without_bearer_scheme_is_401(client):
    r = client.get("/v1/settings", headers={"Authorization": TOKEN})
    assert r.status_code == 401


def test_unconfigured_server_refuses_protected_routes(make_client):
    client = make_client(api_token="")
    r = client.get("/v1/settings", headers=AUTH)
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "server_not_configured"


def test_unconfigured_server_still_answers_health(make_client):
    client = make_client(api_token="")
    assert client.get("/v1/health").status_code == 200


def test_unknown_route_uses_standard_error_shape(client):
    r = client.get("/v1/does-not-exist", headers=AUTH)
    assert r.status_code == 404
    body = r.json()
    assert set(body["error"]) == {"code", "message"}


def test_wrong_method_uses_standard_error_shape(client):
    r = client.delete("/v1/health")
    assert r.status_code == 405
    assert r.json()["error"]["code"] == "method_not_allowed"
