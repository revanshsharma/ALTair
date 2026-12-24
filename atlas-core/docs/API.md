# Atlas Core API

Base path: `/v1`. All request and response bodies are JSON. Interactive documentation is served at `/docs` (Swagger UI) when the server is running; ReDoc is turned off.

## Authentication

Every route except `GET /v1/health` needs the access token:

```
Authorization: Bearer <API_TOKEN>
```

- Missing or wrong token: `401 unauthorized`.
- Server started without `API_TOKEN`: `503 server_not_configured` for every protected route. This is intentional, so the API never runs open.
- The token is compared in constant time and is never echoed in responses or logs.

## Permissions

Each capability is either granted or not, through the `PERMISSIONS` setting (comma-separated). A route whose capability is not granted returns `403 permission_denied`.

| Permission | Covers |
|---|---|
| `chat` | `POST /v1/chat` |
| `memory.read` | `GET /v1/memory`; memory is also used in chat replies only when this is granted |
| `memory.write` | `POST`, `PUT`, `DELETE /v1/memory` |
| `settings.write` | `PUT /v1/settings`, and `POST /v1/agents` (creating an agent is treated as a settings change) |
| `tools.execute` | `GET /v1/tools`, `POST /v1/tools/execute` |
| `voice` | `POST /v1/voice` |
| `vision` | `POST /v1/vision` |
| `gesture.control` | `POST /v1/gesture` |
| `training.export` | Reserved for exporting training data through the API. Not exposed yet; use the command-line script. |

Default: `chat,memory.read,memory.write,settings.write`. Tools, voice, vision, gesture control and training export are off until you add them.

## Errors

Every error uses the same shape:

```json
{"error": {"code": "permission_denied", "message": "This action needs the 'tools.execute' permission, which is not turned on."}}
```

| HTTP | code | Meaning |
|---|---|---|
| 401 | `unauthorized` | Token missing or wrong |
| 403 | `permission_denied` | Capability not granted |
| 404 | `not_found`, `agent_not_found`, `tool_not_found` | Item does not exist (or agent disabled) |
| 405 | `method_not_allowed` | Wrong HTTP method |
| 409 | `conflict` | Agent name already exists |
| 422 | `invalid_input` | Validation failed; the message names the first bad field |
| 422 | `unknown_provider` | Provider name not in the registry |
| 429 | `rate_limited` | Too many requests in the last minute |
| 501 | `provider_not_implemented` | Atlas placeholder model asked to answer |
| 501 | `speech_to_text_not_configured`, `vision_not_configured`, `gesture_actuator_not_configured` | Feature routed but its engine is not connected yet |
| 500 | `internal_error` | Unexpected failure; details are logged on the server only |
| 502 | `provider_unavailable` | The model server did not answer or refused the request. Upstream error text is never returned. |
| 503 | `provider_not_configured` | Provider missing its key or model |
| 503 | `server_not_configured` | No `API_TOKEN` set on the server |

## Endpoints

### GET /v1/health (no token)

Returns service status and a database check.

```json
{"status": "ok", "version": "0.1.0", "database": "ok"}
```

`status` is `degraded` and `database` is `unavailable` if the database query fails.

### POST /v1/chat

Request:

```json
{
  "message": "What tea should I buy?",
  "session_id": "default",
  "provider": "ollama",
  "model": "llama3",
  "use_memory": true,
  "agent_id": null
}
```

- `message`: 1 to 8000 characters. Required.
- `session_id`: letters, digits, `_`, `.`, `-`; up to 64 characters. Default `default`. Each session keeps its own history.
- `provider`: `claude`, `ollama`, `openai_compatible` or `atlas_custom`. Default: the active provider in settings.
- `model`: optional. If omitted, the stored model is used only when it belongs to the chosen provider; otherwise the provider's default is used.
- `use_memory`: default `true`. Memory is used only if `memory.read` is also granted.
- `agent_id`: optional. A disabled or unknown agent returns `404 agent_not_found`.

Response:

```json
{
  "reply": "...",
  "session_id": "default",
  "provider": "ollama",
  "model": "llama3",
  "system_prompt_version": "2026-12-24.1",
  "memory_used": 1,
  "input_tokens": null,
  "output_tokens": null
}
```

Both chat turns are stored only when the provider answers successfully. Unknown fields in the request are rejected with 422.

### GET /v1/memory

Needs `memory.read`. Query parameters: `session_id` (optional), `kind` (`preference`, `fact` or `note`), `limit` (1 to 200, default 50), `offset`. Newest first.

### POST /v1/memory

Needs `memory.write`. Returns `201` with the stored item.

```json
{"kind": "preference", "content": "I like green tea", "session_id": null, "tags": ["drinks"], "sensitive": false}
```

- `kind`: default `note`.
- `content`: 1 to 2000 characters.
- `tags`: up to 10 tags, each up to 32 characters, stored lowercase.
- `sensitive`: when `true` the item is never sent to a model.

### PUT /v1/memory/{id}

Needs `memory.write`. Any of `content`, `tags`, `sensitive` may be given. Returns the updated item, or `404 not_found`.

### DELETE /v1/memory/{id}

Needs `memory.write`. Returns `204`, or `404 not_found`.

Memory writes are recorded in the audit log.

### GET /v1/agents

Needs only the access token. Lists agents (name, system prompt, provider, model, enabled).

### POST /v1/agents

Needs `settings.write`. Returns `201`.

```json
{"name": "Coach", "description": "", "system_prompt": "Be a fitness coach.", "provider": "ollama", "model": "llama3", "enabled": true}
```

- `name`: 1 to 64 characters, unique. Duplicate: `409 conflict`.
- `system_prompt`: up to 4000 characters.

An agent's system prompt is added to the base instructions when it is used in chat.

### GET /v1/tools

Needs `tools.execute`. Lists the tools available.

### POST /v1/tools/execute

Needs `tools.execute`.

```json
{"tool": "clock.now", "arguments": {}}
```

Available tools: `clock.now` (current UTC time) and `system.info` (platform, release, Python version). There is no shell, file, web or device-control tool. Unknown tools return `404 tool_not_found`. Arguments are limited to 4000 characters.

Response: `{"tool": "clock.now", "result": {"utc": "..."}}`.

### POST /v1/voice

Needs `voice`. Accepts either `text` (1 to 8000 characters) or `audio_base64`.

- With `text`: runs a normal chat turn and returns the same shape as `/v1/chat`, with `audio_base64` set to `null`. If `speak_reply` is `true`, a `speech_note` field explains that spoken replies are not set up yet.
- With only `audio_base64`: returns `501 speech_to_text_not_configured`.
- With neither: `422`.

### POST /v1/vision

Needs `vision`. Body: `image_base64` (valid base64, up to about 4 MB decoded) and optional `question`. Invalid base64 or an oversized image returns `422`. A valid image returns `501 vision_not_configured` until an image engine is connected.

### POST /v1/gesture

Needs `gesture.control`. Body: `gesture` (one of `pinch_click`, `two_finger_scroll`, `fist_pause`, `open_palm`, `none`), `confidence` (0 to 1), optional `x` and `y` (0 to 1). Returns `501 gesture_actuator_not_configured`. No computer control is connected. This is deliberate and needs your approval before it is built.

### GET /v1/settings

Needs the access token. Returns:

```json
{
  "active_provider": "ollama",
  "active_model": "llama3",
  "providers": [
    {"name": "claude", "kind": "external", "configured": false, "detail": ""},
    {"name": "ollama", "kind": "local", "configured": true, "detail": ""},
    {"name": "openai_compatible", "kind": "local", "configured": false, "detail": ""},
    {"name": "atlas_custom", "kind": "custom", "configured": false, "detail": ""}
  ],
  "permissions": ["chat", "memory.read", "memory.write", "settings.write"],
  "system_prompt_version": "2026-12-24.1",
  "collect_training_candidates": false
}
```

No keys or tokens appear in this response.

### PUT /v1/settings

Needs `settings.write`. Accepts only `active_provider` and `active_model`. Permissions and training collection cannot be changed through the API; change them in the server configuration. Unknown fields return `422`. The change is stored in the database and survives a restart.

## Rate limiting

Each caller (identified by part of the access token, or by client address when no token is sent) may make `RATE_LIMIT_PER_MINUTE` requests per minute to protected routes. `GET /v1/health` is not limited. Over the limit: `429 rate_limited`.

## Incomplete features

- Atlas model: placeholder only (`atlas_custom` returns 501).
- Voice: no speech-to-text or text-to-speech engine.
- Vision: no image engine.
- Gesture: no control of the computer.
- Training export through the API: not exposed; use `scripts/export_training.py`.
- Streaming replies: not supported; each chat call returns one complete reply.
