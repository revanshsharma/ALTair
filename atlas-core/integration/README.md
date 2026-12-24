# Integration with the existing ALTair code

This folder is the plan for connecting the existing ALTair code to Atlas Core. Nothing in your ALTair repository has been changed. The only new code here is `atlas_core_client.py`, a standalone helper file that any part of ALTair can import later.

Two things need your approval before anything changes in your existing files:

1. Editing the existing ALTair files, for example to point the frontend or the old backend at the new API. This will be provided as a separate patch you can read and accept or reject.
2. Turning on any feature that controls the computer (gesture control or the old system-control routes). These are not ported.

## Approach

Run Atlas Core next to the old backend. Move one feature at a time, starting with chat. The old backend keeps working until each route is switched over. Nothing is deleted.

Steps:

1. Run Atlas Core on its own port (for example 8080) with its own database, separate from the old ALTair data.
2. Use `atlas_core_client.py` from new code, or from a small wrapper, to call the new API. It reads the address and token from environment variables.
3. Move the frontend calls one group at a time, following the table below. Every call must now send the access token, which the old API never required.
4. When all groups work, retire the old routes. This is a separate, approved step.
5. Copy old memory into the new store only after you agree. The old memory is left as it is until then.

## Route mapping (old ALTair to Atlas Core)

Old routes are mounted under prefixes in the old backend's main file. The new routes all sit under `/v1` and require the access token, except health.

| Old route | New route | Status |
|---|---|---|
| `GET /` and `GET /system/status` | `GET /v1/health` | Health only. Hardware and OS status is not ported. |
| `POST /chat` | `POST /v1/chat` | Ported. Adds session, provider and memory options. |
| `POST /chat/stream` | none | Not ported. Streaming replies are not supported yet. |
| `POST /llm/generate` | `POST /v1/chat` with `provider` | Ported. |
| `GET /llm/models` | `GET /v1/settings` (providers list) | Ported in a different shape. |
| `POST /llm/switch` | `PUT /v1/settings` | Ported. |
| `POST /memory/store` | `POST /v1/memory` | Ported. Adds kinds, tags, sensitive flag. |
| `GET /memory/history` | `GET /v1/memory` | Ported. Filter by session and kind. |
| `POST /memory/search` | none directly | Search is done inside chat (relevant memory is picked for each message). A search endpoint can be added if needed. |
| `DELETE /memory/{session_id}` | `DELETE /v1/memory/{id}` | Changed: deletes one item, not a whole session. Deleting a whole session is not ported. |
| `POST /voice/process` | `POST /v1/voice` | Text input works. Audio input returns "not set up" until a speech engine is connected. Needs the `voice` permission. |
| `POST /voice/tts` | `POST /v1/voice` with `speak_reply` | Only a note is returned. Speech output is not connected. |
| `GET /voice/status`, `POST /voice/wake` | none | Not ported. Wake-word listening is not part of Atlas Core yet. |
| `POST /gesture/action` | `POST /v1/gesture` | Permission-checked, returns "not set up". No computer control. Needs approval. |
| `GET /gesture/state`, `POST /gesture/pause` | none | Not ported. |
| `POST /system/open-app`, `/system/open-url`, `/system/volume`, `GET/POST /system/clipboard` | none | Deliberately not ported. These control the computer and need your approval first. |
| `POST /osint/search`, `/osint/lookup`, `/osint/geo` | none | Not ported. The old code fetched web addresses without checks; any new version needs a safe design and approval. |
| `WS /ws/status`, `WS /ws/gestures` | none | Not ported. Atlas Core uses request and response only for now. |

Helper methods in `atlas_core_client.py` match the mapped rows: `health`, `chat`, `list_memory`, `remember`, `forget`, `settings`, `switch_provider`, `voice_text`.

## What changes for the frontend

- Every protected call sends `Authorization: Bearer <token>`. The token is held by the server-side part of ALTair, not in browser code.
- Errors come back as `{"error": {"code", "message"}}`. Show the message; do not show raw error text.
- The frontend never receives provider keys. The Claude key lives only in the server's configuration.

## Testing the client

`atlas_core_client.py` was run in-process against the real Atlas Core app (scratch database, token generated at run time). All nine checks passed: health, memory save and list and delete, settings read and switch, chat with no model server (clear 502), voice without permission (403), and wrong token (401). The chat check depended on no model server running on this machine.

## Not done here

- No change to the old ALTair code, its tests, its frontend or its database.
- No migration of old memory data.
- No connection to a live old backend (its dependencies were not installed in this environment).
- No patch file yet. A patch will be prepared only after you approve the plan.
