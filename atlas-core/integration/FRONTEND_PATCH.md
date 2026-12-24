# Proposed changes to connect ALTair to Atlas Core

This is a proposal only. No existing ALTair file has been changed. Nothing here is applied until you approve it. Each file path is the path in the ALTair repository. Line numbers refer to the `main` branch at commit `5ef7a5b`.

## What was checked

- The frontend-side code in the repository, `backend/artifacts/api-server` and `backend/artifacts/mockup-sandbox`, was searched for network calls (`fetch`, `axios`, `http://`, `https://`, `localhost`). None call the old backend.
- `backend/artifacts/api-server/src/routes/health.ts` serves only a health check (`/healthz`).
- `backend/artifacts/mockup-sandbox/src/App.tsx` and its components are UI mockups with no backend calls.

Result: no existing frontend page calls the old backend today, so there is no frontend line to change yet. The change is on the backend side, where the old routes can forward to Atlas Core. A future web frontend would then send the access token from its server-side code, never from the browser.

## Proposed changes, backend (not applied)

Idea: the old routes forward to Atlas Core only when `ATLAS_CORE_URL` is set. When it is empty, the old code runs as now. Nothing is deleted.

1. `backend/altair-backend/core/config.py`
   - In the `Settings` class (starts at line 15), add two settings next to the LLM base URLs (around line 40): `ATLAS_CORE_URL` (default empty) and `ATLAS_CORE_TOKEN` (default empty).

2. `backend/altair-backend/api/routes/chat.py`
   - `chat` handler (lines 22 to 58): when `ATLAS_CORE_URL` is set, send the message to Atlas Core `POST /v1/chat` with the bearer token, instead of calling `llm.generate` and `memory.store_exchange`. Keep the current code as the fallback.
   - `/stream` (line 60): not ported. Keep as is.

3. `backend/altair-backend/api/routes/memory.py`
   - `get_history` (line 27) maps to `GET /v1/memory`.
   - `store_memory` (line 38) maps to `POST /v1/memory`.
   - `search_memory` (line 53): no direct equivalent. Relevant memory is chosen inside chat, so this stays as is for now.
   - `clear_session_memory` (line 67): the new route deletes one item, `DELETE /v1/memory/{id}`, not a whole session. Deleting a whole session is not ported. Needs your choice before changing.

4. `backend/altair-backend/api/routes/llm.py`
   - `list_models` (line 21) maps to `GET /v1/settings` (providers list). The reply shape differs.
   - `switch_model` (line 35) maps to `PUT /v1/settings`.
   - `generate` (line 56) maps to `POST /v1/chat` with the `provider` option.

5. `backend/altair-backend/api/routes/voice.py`
   - `process_voice` (line 29) maps to `POST /v1/voice`. Text input only. Audio input returns "not set up" until a speech engine is connected.
   - `text_to_speech` (line 45): only a note is returned. Speech output is not connected.
   - `voice_status` (line 58) and `set_wake_word` (line 66): not ported.

6. `backend/altair-backend/api/main.py`
   - Router mounting (lines 57 to 63) does not need to change for the forwarding approach.

Not proposed for now, and each needs your approval first (see `integration/README.md`):
- `backend/altair-backend/api/routes/system.py`: computer control (open app, open URL, volume, clipboard). Not ported.
- `backend/altair-backend/api/routes/gesture.py`: gesture control. Not ported.
- `backend/altair-backend/api/routes/osint.py`: web lookups. Not ported until a safe design is agreed.
- `backend/altair-backend/api/websocket/status_ws.py` and `gesture_ws.py`: not ported.

## Rules for any change

- Every call to Atlas Core sends `Authorization: Bearer <token>`. The token is read from the environment on the server, never stored in code or sent to a browser.
- Errors from Atlas Core come back as `{"error": {"code", "message"}}`. Show the message only.
- Provider keys stay on the Atlas Core server.
- Atlas Core runs on its own port with its own database. The old data is not moved until you agree.

## How to apply (after approval)

1. Start Atlas Core on its own port with its own database, and set `ATLAS_CORE_URL` and `ATLAS_CORE_TOKEN` in the old backend's environment.
2. Make the backend changes above one group at a time (chat first), testing each group.
3. Keep the old routes until every group works. Retiring them is a separate, approved step.
