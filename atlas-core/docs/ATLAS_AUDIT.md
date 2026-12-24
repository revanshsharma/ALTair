# ATLAS (ALTair) Repository Audit

Repository: https://github.com/revanshsharma/ALTair (single commit 5ef7a5b, "Initial ALTair project upload", 176 files)
Local clone used for the audit: /workspace/agent/atlas-work/altair-src (not modified)
Method: every Python, TypeScript, config and documentation file was read. Nothing from the repository was executed, installed or run. Code was treated as untrusted data.

---

## 0. Summary

ALTair (named "A.L.T.A.I.R" inside the code, "ATLAS" in the brief) is a localhost-only FastAPI backend for a personal desktop assistant. It has chat, voice (speech in, text-to-speech out), hand-gesture mouse control through a webcam, OS tools (open apps and URLs, volume, clipboard, media keys), SQLite memory and some OSINT (open-source intelligence) helpers.

What works well as a base:
- A clear folder split for each domain (voice, vision, LLM, memory, tools, security).
- Local model support for Ollama, LM Studio and llama.cpp, with a simple provider pattern.
- Pydantic schemas and a typed settings class.
- A WebSocket status feed and a gesture event feed.

What blocks a safe, reusable product:
- No authentication anywhere. Every route is open to any program on the same machine, and browsers can reach it too because CORS allows credentials.
- Several routes drive the real mouse, keyboard, clipboard and browser, or fetch arbitrary web addresses, with no permission checks.
- No Claude or OpenAI provider. The LLM layer is hard-wired to local model servers.
- Two different modules are both named `atlas_core`, and the real orchestrator is never started.
- Gesture logic exists in three places. The LLM and voice paths call the LLM layer by different routes.
- The frontend is only a UI mockup with no calls to the backend. The Node API server has one health route and no connection to the Python backend.
- Only SQLite. No users, no ownership of memories, no migrations.

---

## 1. Architecture

### 1.1 Repository layout (backend/altair-backend)

| Area | Files | Role |
|---|---|---|
| api | main.py, routes/ (chat, memory, llm, voice, gesture, system, osint), websocket/ (status_ws, gesture_ws), middleware/ (security, logging), schemas/, dependencies/common.py | FastAPI app, routes mounted without a version prefix |
| core | atlas_core.py, config.py, tool_router.py, permissions.py, state_manager.py, logger.py | Orchestrator, settings, tool registry, capability tiers (defined, not enforced), live state |
| LLM | llm_manager.py, providers/ollama, lmstudio, llamacpp, memory_context.py, prompt_router.py | Provider manager, context builder, intent regex |
| Memory | memory_manager.py, sqlite_memory.py, conversation_store.py, embeddings.py | Async wrapper over SQLite, duplicate conversation store, embedding stub |
| voice | speech_pipeline.py, tts_engine.py, wakeword.py, voice_core.py | STT, TTS, wake word |
| vision | tracking.py, gesture_engine.py, cursor_controller.py, hand_control.py | MediaPipe tracking, gesture dispatch, cursor control |
| Gestures | gesture_router.py, gesture_actions.py, gesture_states.py | Landmark classification, actions, hold and drag state |
| tools | app_launcher.py, system_tools.py, clipboard_tools.py, file_tools.py, browser_tools.py, media_tools.py | OS-level actions |
| security | command_filter.py, validator.py, rate_limiter.py, sandbox.py, permissions.py | Whitelists, validators, unused limiter, sandbox stub |
| Automation | scheduler.py, task_manager.py, triggers.py, workflow_engine.py | Task queue, scheduler, workflows. Not connected to any route or startup code |
| Osint | search_engine.py, web_lookup.py, profile_lookup.py, geolocation.py | DuckDuckGo HTML scraping, URL fetch, multi-site profile lookup, IP geolocation |

Top-level repository files: core/atlas_core.py (a separate client script), voice/voice_core.py (a microphone loop), vision/hand_control.py (a webcam loop that runs at import time), tests/voice_test.py, run_test.py, test_response.mp3 (a sample audio file), .gitignore.

### 1.2 Current architecture (as built)

```mermaid
flowchart LR
  subgraph Machine[One desktop machine]
    Mic[Microphone] --> VC[voice_core.py loop]
    Cam[Webcam] --> HT[vision/tracking.py]
    HT --> GE[vision/gesture_engine.py]
    HT -.duplicate logic.-> HC[vision/hand_control.py]
    VC -->|HTTP /voice/process| API
    VC -->|core/atlas_core.py ask_atlas| API
    API[FastAPI api/main.py<br/>no auth, localhost check only]
    API --> R1[/chat, /memory/]
    API --> R2[/llm/]
    API --> R3[/voice/]
    API --> R4[/gesture/ -> pyautogui]
    API --> R5[/system/ -> OS]
    API --> R6[/osint/ -> web]
    API --> WS[/ws/status, /ws/gestures]
    R1 --> MM[MemoryManager] --> DB[(SQLite file)]
    R2 --> LM[LLMManager] --> OL[Ollama :11434]
    LM --> LS[LM Studio :1234]
    LM --> LC[llama.cpp :8080]
    R3 --> SP[SpeechPipeline] --> LM
    SP --> MM
    R4 --> GA[GestureEngine / cursor]
    GE --> GA
  end
  Node[Node API server<br/>/api/healthz only] -. no link .- API
  Mock[React mockup sandbox<br/>no backend calls] -. no link .- API
```

Note on the request path: the README security diagram says User -> PromptRouter -> ToolRouter -> CommandFilter -> Tools. In the code, the routes do not go through that chain. `/system/open-app` and `/system/open-url` call tools directly, and `/gesture/action` calls pyautogui directly. The AtlasCore orchestrator that holds the chain is never started (see 1.3).

### 1.3 Dead and duplicated code

- `backend/altair-backend/core/atlas_core.py` (AtlasCore with startup, process, shutdown) is never started by `api/main.py`. `run_test.py` is the only caller. So intent routing and tool registration described in the README do not run in the server.
- Two modules share the name `atlas_core`: the top-level `core/atlas_core.py` (an HTTP client that calls the backend, then falls back to Ollama directly) and the backend `core/atlas_core.py` (the orchestrator). This causes import confusion.
- Gesture logic exists four times: `vision/hand_control.py` (standalone, runs at import), `vision/gesture_engine.py` plus `vision/cursor_controller.py`, `Gestures/gesture_router.py` plus `Gestures/gesture_actions.py`, and `Gestures/gesture_states.py`.
- Conversation storage exists twice: `Memory/memory_manager.py` and `Memory/conversation_store.py`.
- Two LLM call paths: the routes call `LLMManager` directly, and `voice/speech_pipeline.py` calls `get_llm_manager` and `get_memory_manager` directly with its own logic.
- Automation (scheduler, task manager, triggers, workflow engine) has no import site in routes or startup. It is a design, not a running feature.
- `security/rate_limiter.py` and `core/permissions.py` are never applied to any route.

### 1.4 Startup and runtime

- Entry: `python -m uvicorn api.main:app --host 127.0.0.1 --port 8000`. The lifespan only sets state. No LLM check, no DB check, no tool registration.
- Settings come from `core/config.py` (pydantic-settings) and `data/configs/.env`.
- `sqlite_memory` runs `init_db()` at import time, which is a side effect on import.
- `voice/voice_core.py` and `vision/hand_control.py` start loops at import time (hand_control has no main guard). Importing them is unsafe in tests.
- Logging writes to `data/logs/altair.log` with a timed rotating handler.

---

## 2. LLM and Ollama integration

What exists:
- `LLM/providers/ollama_provider.py`: async httpx client. `/api/tags` lists models. `/api/chat` supports non-stream and stream (NDJSON).
- `LLM/providers/lmstudio_provider.py` and `llamacpp_provider.py`: OpenAI-compatible `/v1/models` and `/v1/chat/completions`, with SSE stream parsing.
- `LLM/llm_manager.py`: `_PROVIDERS` dictionary of ollama, lmstudio and llamacpp. `switch()` validates only against that dictionary. `list_models()` aggregates all providers. `generate()` and `stream()` build context with `build_context()` and cap history at 20 entries.
- `LLM/memory_context.py`: builds a message list. Always adds a system message with a default identity prompt for "A.L.T.A.I.R".

Problems:
1. No Claude (Anthropic) provider and no OpenAI provider. Adding one means editing `_PROVIDERS` by hand and keeping the duck-typed interface (list_models, generate, stream) in step. There is no base class or interface file.
2. The manager's `generate()` calls `self._active` with `system_prompt=None`, so the system prompt is passed by context only. Different providers may treat the system role differently.
3. Model names and base URLs have hardcoded defaults (`llama3`, 127.0.0.1 ports). There is no health check: `/llm/models` returns an error if a server is down, with no clear status.
4. `/llm/switch` changes the active provider for the whole process with no authentication. Any local program can switch models.
5. `/llm/generate` exposes a raw prompt endpoint with no rate limit and no length limit.
6. The top-level `core/atlas_core.py` falls back to Ollama at `127.0.0.1:11434` with model `llama3` directly, bypassing the backend.
7. Streaming on `/chat/stream` returns SSE with a `[DONE]` marker. Errors in the middle of a stream are not documented.
8. No token counting, no timeouts per provider beyond `LLM_TIMEOUT` (120 seconds), no retry, no cost or usage tracking.

Ollama status: the code is a reasonable HTTP client. It has not been tested in this audit because no Ollama server was available in the audit environment.

---

## 3. Voice

What exists:
- `voice/speech_pipeline.py`: speech-to-text with the SpeechRecognition library (Google web recognizer), then the LLM, then text-to-speech.
- `voice/tts_engine.py`: pyttsx3 synthesis to a temporary WAV file, returned as base64. Runs in an executor.
- `voice/wakeword.py`: a thread that uses Google speech-to-text to spot the wake word. The docstring says "energy-based", but the code uses speech recognition, which is slower and needs internet.
- `voice/voice_core.py`: a standalone microphone loop with Google STT, edge-tts (en-US-AriaNeural) with playsound, and a pyttsx3 fallback. Local commands for time and greetings. The loop triggers on the word "atlas". It imports `core.atlas_core` through a sys.path change.
- `POST /voice/process`, `POST /voice/tts`, `GET /voice/status`, `POST /voice/wake`.

Problems:
1. Speech-to-text depends on a cloud service (Google web API). It is not local, and it can fail with no fallback.
2. `voice_core.py` has hardcoded Windows application paths that include a personal user folder. These must be removed before any sharing.
3. The wake word is the string "altair" but the brief and assistant name say "atlas". The name is a config value, but the mismatch needs a decision.
4. `tests/voice_test.py` writes `test_response.mp3` into the current working directory and has no real assertions.
5. `pyaudio` is listed in requirements and is hard to install on Linux and macOS without system audio headers.
6. edge-tts needs internet. playsound is an old package with known issues.
7. Voice routes return base64 audio in JSON. This is fine for short replies but not for long streams.
8. The voice path calls the LLM by its own route. Changing LLM behavior in one place does not change the other.

---

## 4. Gesture and vision

What exists:
- `vision/tracking.py`: MediaPipe Hands (legacy `mp.solutions.hands` API) in a daemon thread, reading `cv2.VideoCapture(CAMERA_INDEX)`. Calls a landmarks callback.
- `Gestures/gesture_router.py`: heuristic classification (pinch, scroll, open palm, fist).
- `Gestures/gesture_states.py`: hold and drag state machine (IDLE, DETECTED, HOLDING, DRAGGING, RELEASED).
- `vision/gesture_engine.py`: maps gesture to action (for example pinch_click to left_click), applies a confidence threshold (`GESTURE_CONFIDENCE` 0.75), has pause state and broadcasts over `/ws/gestures`.
- `vision/cursor_controller.py`: async wrappers around pyautogui (move, click, double click, drag, scroll).
- `POST /gesture/action`, `GET /gesture/state`, `POST /gesture/pause`.
- `vision/hand_control.py`: the original standalone script. Fist pauses, two-finger scroll, three-finger right click, pinch click and drag, thresholds 28 and 45, smoothing 6. Uses `ctypes.windll`, so it is Windows only, and it opens a cv2 window.

Problems:
1. `POST /gesture/action` moves the real mouse and clicks, with no authentication and no confirmation. Any local program (or any web page through a fetch request to localhost, subject to CORS rules) can click for the user. This is the highest-impact endpoint in the repo.
2. The gesture logic is duplicated in four places and the thresholds differ. Fixing one will not fix the others.
3. `tracking.py` spins on camera read failure with no sleep, which uses a full CPU core when the camera is unplugged.
4. `hand_control.py` runs its loop at import time, and uses Windows-only calls.
5. `gesture_actions.py` contains alt+left and alt+right hotkeys. These are real keyboard events, not gestures in the app.
6. The gesture engine uses `asyncio.run` inside a frame loop in the README example, which creates a new event loop per frame. That is slow and incorrect.
7. Camera and MediaPipe are hardware-dependent. They have not been run in this audit (no camera).

---

## 5. Memory and database

What exists:
- `Memory/sqlite_memory.py`: tables `memory(id, content, session_id, tags JSON, permanent, created_at)` and `conversations(id, session_id, role, content, created_at)`. Search is LIKE-based.
- `Memory/memory_manager.py`: async wrapper with store, store_exchange, get_history, get_context, search and clear_session.
- `Memory/conversation_store.py`: a second session wrapper that duplicates conversation functions.
- `Memory/embeddings.py`: a stub that returns an empty vector. Semantic search is not implemented.
- `DELETE /memory/{session_id}` deletes every row for a session. There is no delete by memory id.

Problems:
1. No user or owner concept. Anyone on the machine can read or delete any session.
2. No per-item delete or update. The brief asks for update and delete of individual memories.
3. Connections are not closed explicitly. `utcnow` is used (deprecated in Python 3.12).
4. `init_db()` runs at import, which makes tests write to the real data folder.
5. No migrations (no Alembic). Schema changes need manual work.
6. Only SQLite. Concurrent writes from the voice thread and API can lock the file.
7. Memory is not separated from training data, and there is no approval flow. Conversations are simply stored.
8. Session IDs are free-form strings. `validate_session_id` exists in the validator but is not applied to routes.
9. No retention rule, no export and no deletion-by-user request path.

---

## 6. Prompts, tools and intents

- `LLM/prompt_router.py`: regex intents (OPEN_APP, OPEN_URL, SET_VOLUME, SYSTEM_STATUS, SEARCH_WEB, CLIPBOARD, CHAT, UNKNOWN), plus `extract_app_name` and `extract_url`. Used only by the unused AtlasCore orchestrator.
- `core/tool_router.py`: a registry where `invoke` checks the CommandFilter whitelist first. Errors are wrapped as RuntimeError. Not used by the routes.
- `security/command_filter.py`: `_ALLOWED_TOOLS` includes `file.delete` and `file.write`. `_BLOCKED_PATTERNS` is a substring list (rm -rf, sudo and so on), which is easy to bypass. `is_allowed_app` uses substring matching, so a short or empty name can match a whitelisted app.
- `tools/app_launcher.py`: opens whitelisted apps. On Windows it uses `shell=True` with `start`. `open_url` has no whitelist.
- `tools/browser_tools.py`: `open`, `fetch_text` and `fetch_title` accept any URL. This is a server-side request forgery (SSRF) risk: the backend can be used to reach private network addresses and local services.
- `tools/file_tools.py`: confined to `data/` with a `startswith` check. The check can be fooled by sibling folder names (for example `data_evil`).
- `security/validator.py`: `is_safe_path` uses the same weak prefix check.
- `tools/system_tools.py`: volume through osascript (macOS), amixer (Linux) or nircmd (Windows, not bundled).
- `tools/media_tools.py`: sends media key presses and takes screenshots into `data/cache`.
- The system prompt in `LLM/memory_context.py` names the assistant "A.L.T.A.I.R". There is no versioned system instruction and no record of which prompt produced which answer.

---

## 7. OSINT and external lookups

- `Osint/search_engine.py`: scrapes DuckDuckGo HTML.
- `Osint/web_lookup.py`: fetches any URL and extracts text.
- `Osint/profile_lookup.py`: aggregates results from many platforms by username or name.
- `Osint/geolocation.py`: ip-api.com lookup.
- Routes `/osint/search`, `/osint/lookup`, `/osint/geo` have no authentication and no allowlist.

Risk: profile lookup by name or username and IP geolocation are capabilities that can be used to track people. Scraping sites can break their terms of service. These should be kept behind explicit owner approval and off by default in any new build.

---

## 8. Security review

Severity is a rough judgment for a machine that is used by one person on a trusted network.

| # | Finding | Where | Severity |
|---|---|---|---|
| S1 | No authentication on any route or WebSocket | api/main.py, all routes | High |
| S2 | Localhost check only, on the client address. CORS is set to allow credentials, so a browser page on an allowed origin can call routes and read responses | security_middleware.py, main.py | High |
| S3 | `/gesture/action` controls the real mouse and clicks | api/routes/gesture.py | High |
| S4 | `/system/open-url` and `/osint/*` and `/tools` fetch arbitrary URLs (SSRF) | system.py, osint.py, browser_tools.py | High |
| S5 | `file.delete` and `file.write` are in the tool whitelist | security/command_filter.py | Medium |
| S6 | `/system/clipboard` POST takes content as a query parameter (visible in logs) | system.py | Medium |
| S7 | Weak default `SECRET_KEY` value, not used by any code path | core/config.py | Low (no use) |
| S8 | Rate limiter exists but is not wired | security/rate_limiter.py | Medium |
| S9 | Permissions tiers exist but are not enforced | core/permissions.py | Medium |
| S10 | App whitelist uses substring match | security/command_filter.py | Medium |
| S11 | Path checks use prefix match | security/validator.py, tools/file_tools.py | Medium |
| S12 | Windows `shell=True` with `start` | tools/app_launcher.py | Medium |
| S13 | Personal Windows user path hardcoded | voice/voice_core.py | Low (privacy) |
| S14 | Logs contain request paths and may contain user text | logging_middleware.py, logger.py | Low |
| S15 | Memory has no owner and no per-item delete | Memory/ | Medium |
| S16 | Google and edge-tts send voice to external services with no notice | voice/ | Medium (privacy) |
| S17 | No secret handling: no keys in use today, but no pattern for them either | config.py | Info |

Positive notes: no `os.system` with user input was found, the CommandFilter has a clear intent, and the sandbox stub documents where execution would go.

---

## 9. Environment variables (current)

| Variable | Default | Used by |
|---|---|---|
| HOST | 127.0.0.1 | uvicorn |
| PORT | 8000 | uvicorn |
| DEBUG | false | reload |
| ALLOWED_ORIGINS | localhost:3000 | CORS |
| SECRET_KEY | altair-dev-secret-change-in-production | not used in code paths |
| LOCALHOST_ONLY | true | security middleware |
| SQLITE_PATH | data/memory/altair.db | memory |
| DEFAULT_LLM_PROVIDER | ollama | LLM manager |
| DEFAULT_MODEL | llama3 | LLM manager |
| OLLAMA_BASE_URL | http://127.0.0.1:11434 | Ollama provider |
| LMSTUDIO_BASE_URL | http://127.0.0.1:1234 | LM Studio provider |
| LLAMACPP_BASE_URL | http://127.0.0.1:8080 | llama.cpp provider |
| LLM_TIMEOUT | 120 | providers |
| WAKE_WORD | altair | wake word |
| VOICE_SAMPLE_RATE | 16000 | voice |
| CAMERA_INDEX | 0 | tracking |
| GESTURE_CONFIDENCE | 0.75 | gesture engine |
| RATE_LIMIT_REQUESTS | 100 | unused |
| RATE_LIMIT_WINDOW | 60 | unused |
| TELEMETRY_INTERVAL | 2.0 | status WebSocket |

No Anthropic, OpenAI or database URL variable exists.

---

## 10. Dependencies that block local-LLM independence

1. `SpeechRecognition` with Google's web recognizer needs internet and a Google service. Offline speech needs Vosk or a similar local engine, which is listed as an optional comment only.
2. `edge-tts` (in the top-level voice script) needs internet. The backend uses pyttsx3, which works offline but uses the system voice.
3. `pyaudio` needs system audio headers to install.
4. `mediapipe==0.10.21` and `opencv-python==4.11.0.86` are pinned. They are heavy and may not install on newer Python versions. The code uses the legacy `mp.solutions` API.
5. `pyautogui` needs a display. It fails on headless servers.
6. `pvporcupine` (wake word) needs a license key. It is an optional comment only.
7. `sentence-transformers` (local embeddings) is an optional comment only, so semantic memory does not run.
8. Ollama, LM Studio or llama.cpp must be installed and running on the same machine. No model is bundled.
9. The Python version is 3.12 or newer per README, while the pinned packages may lag behind.
10. `asyncio>=3.4.3` in requirements is a stdlib module and a wrong pin. It should be removed (not an error, but misleading).
11. The requirements file mixes runtime and dev packages (pytest and pytest-asyncio are listed with runtime packages).

---

## 11. Frontend integration

- `backend/artifacts/mockup-sandbox`: a Vite and React project with a large shadcn/Radix component library, a generated component list and a preview plugin. `src/App.tsx` loads preview modules by path. It makes no calls to the Python backend, no fetch to `/chat`, no WebSocket. It is a design sandbox, not an application.
- `backend/artifacts/api-server`: an Express 5 TypeScript server with one route, `GET /api/healthz`. It imports `@workspace/api-zod` and `@workspace/db` (workspace packages not included in the upload). It has no link to the Python backend.
- The README documents WebSocket examples for `/ws/status` and `/ws/gestures` for a frontend that does not exist yet.

Consequences:
- There is no real user interface in the repository. Any frontend will be new work.
- The two Node and Python servers have overlapping purposes (health checks) with no plan for which owns the data.
- Ports and paths are not coordinated: the Node server listens on 8080 in production and the Python backend on 8000.
- Route paths in the Python backend are not versioned. The brief's `/v1` design needs a mapping (see section 12).

---

## 12. Proposed architecture

Core idea: one versioned API (`/v1`) that the frontend and voice or gesture clients call. Only the Core API talks to model providers, and only the Core API holds provider keys. Memory and training data are separate stores with separate rules.

```mermaid
flowchart LR
  FE[Frontend or desktop client] -->|HTTPS or localhost, token auth| CORE
  VC[Voice client] --> CORE
  GC[Gesture client] --> CORE
  subgraph CORE[atlas-core FastAPI /v1]
    AUTH[auth + rate limit + validation]
    ORCH[orchestrator + permissions]
    CTX[context builder<br/>short-term session]
    MEM[memory manager<br/>preferences, history, knowledge]
    PM[provider manager]
    AUTH --> ORCH --> CTX
    ORCH --> MEM
    CTX --> PM
  end
  PM --> P1[Claude provider<br/>config only]
  PM --> P2[Ollama provider]
  PM --> P3[OpenAI-compatible provider<br/>LM Studio, llama.cpp, vLLM]
  PM --> P4[Custom Atlas provider<br/>stub]
  CORE --> DB[(PostgreSQL default<br/>SQLite for tests)]
  CORE --> TR[Training pipeline<br/>export, datasets, eval, approval]
  TR -. approved only .-> FT[Future fine-tuning]
```

Key rules in the proposal:
- The frontend never calls an AI provider directly, and never receives a provider key.
- Claude is an external provider and a development assistant only. Connecting Claude does not train Atlas.
- User memory and training data are separate tables. Nothing enters training data without a human approval step.
- Sensitive routes (gesture control, OS tools, OSINT) are off by default and need a permission level.

---

## 13. Integration and migration plan

Phase 1, no changes to the existing repository:
1. Build atlas-core as a new folder with its own tests.
2. Map each old route to a new `/v1` route (table below).
3. Write an adapter document (integration/) showing how the existing frontend or agent would call the new API. Do not edit the existing files without approval.

Phase 2, after approval:
4. Optionally point the old voice client at the new `/v1/chat`.
5. Move memory: a one-time import script from SQLite to Postgres (script written, run only on request).
6. Turn gesture and OS tools on one by one, each behind a permission level.

Phase 3, hardening:
7. Replace the stub custom provider with a real model only when data and training are ready.
8. Add a real frontend, or keep the mockup as a design source.
9. Remove the duplicated gesture logic and the two `atlas_core` names.

Route mapping (old to new):

| Old route | New route | Notes |
|---|---|---|
| POST /chat | POST /v1/chat | Adds provider choice and permission check |
| POST /chat/stream | POST /v1/chat (stream flag) | Stream over SSE in the new core |
| GET /memory/history | GET /v1/memory | Filter by session |
| POST /memory/store | POST /v1/memory | Owner-scoped |
| POST /memory/search | GET /v1/memory?q= | Search |
| DELETE /memory/{session_id} | DELETE /v1/memory/{id} | Per item (new) |
| GET /llm/models | GET /v1/settings (providers) | Provider list |
| POST /llm/switch | PUT /v1/settings | Validated |
| POST /llm/generate | POST /v1/chat | Raw generate removed |
| POST /voice/process | POST /v1/voice | Text or audio input |
| POST /voice/tts | POST /v1/voice (synthesize) | Stub in core |
| POST /gesture/action | POST /v1/gesture | Off by default, permission required |
| POST /system/open-app | POST /v1/tools/execute | Whitelist |
| GET /system/status | GET /v1/health | Status only |
| /osint/* | not migrated | Hand back for approval |
| /ws/status, /ws/gestures | not yet | Planned |

---

## 14. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Unauthenticated OS control (gesture, open-url) on a shared machine | Misuse, unwanted clicks | Token auth, off by default, permission level |
| Changing the existing files breaks the working voice and gesture setup | Lost behavior | Separate repo, adapter doc, approval before edits |
| Claude key handled wrongly | Key leak | Server-side only, env var, never returned |
| Claude mistaken for training | False claim to users | Documented rule, no training claim anywhere |
| Local model not installed | Chat fails | Clear error code and health route, no fake reply |
| Postgres not available for the member | Core will not start | SQLite fallback for tests and local trial |
| Camera and audio hardware untested | Voice and gesture unverified | Stubs, honest test notes |
| Google STT and edge-tts send voice data out | Privacy | Document, offer local engine option |
| OSINT used to profile people | Harm, legal exposure | Excluded by default, needs approval |
| Training on personal memory | Privacy violation | Separate stores, approval before export |
| Dependency pins (mediapipe, opencv) break on new Python | Install failure | Documented Python version, optional extras |

---

## 15. Incomplete or unverified in this audit

- No camera, microphone, speaker or display was available. Gesture, voice and OS tools were not run.
- Ollama, LM Studio and llama.cpp were not running. Their provider code was reviewed, not exercised against a live server.
- The existing repository's own tests were not executed (they import modules that start loops at import time, and they need the full dependency set).
- The Node API server and the mockup were not built.
- Workspace packages (`@workspace/db`, `@workspace/api-zod`) are not in the upload, so the Node server cannot be built from this repository alone.
