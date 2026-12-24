# Architecture

## Goals

- One backend that owns chats, memory, agents, settings and the audit trail, independent of any one model.
- Model providers are plug-ins behind one interface. Keys stay on the server.
- Anything that touches the computer, the microphone, the camera or external accounts is off by default and behind a named permission.
- A path toward an Atlas model of its own, with the training data kept separate from memory.

## Current layout (atlas-core)

```mermaid
flowchart LR
    Client["Frontend or device\n(sends token, never provider keys)"] -->|HTTPS via reverse proxy| API
    subgraph Core["atlas-core (FastAPI)"]
        API["/v1 routes"] --> Guards["Token check\nPermissions\nRate limit\nInput validation"]
        Guards --> Orch["Chat orchestrator"]
        Guards --> Mem["Memory manager"]
        Guards --> Set["Settings and agents"]
        Orch --> Ctx["Context builder\n(instructions, memory, history)"]
        Orch --> PM["Provider manager"]
        PM --> P1["Claude (external)"]
        PM --> P2["Ollama (local)"]
        PM --> P3["OpenAI-style server\n(LM Studio, llama.cpp)"]
        PM --> P4["Atlas placeholder\n(not trained)"]
        Mem --> DB
        Set --> DB
        Orch --> DB
        Orch --> Train["Training candidates\n(only when enabled)"]
    end
    DB[("PostgreSQL\n(SQLite for tests)")]
    P2 --> Ollama["Ollama server"]
    P3 --> LocalSrv["Local model server"]
    P1 --> Cloud["Claude API"]
```

## Request path for a chat message

1. The token is checked. Missing or wrong: stop.
2. The caller's rate limit is checked.
3. The request is validated (length, session name, provider name, no unknown fields).
4. The `chat` permission is checked.
5. If an agent is named, it is loaded (it must exist and be enabled).
6. Memory is selected for this message: sensitive items are never included; preferences always are; the rest are ranked by word overlap.
7. The system instructions are built: base instructions, agent instructions, selected memory.
8. Recent history for this session is trimmed to the turn limit and a character budget, keeping the newest turns and starting on a user message.
9. The chosen provider is called with a timeout.
10. On success, both turns are stored, an audit entry is written, and a training candidate is stored only if collection is switched on.
11. On failure, nothing is stored and the caller gets a safe error message.

## Provider interface

Each provider implements the same small contract:

- `is_configured()`: has what it needs (key, model, address).
- `default_model()`.
- `chat(system, messages)`: returns text, token counts, the model used.
- `list_models()` (optional).
- `info()`: name, kind (external, local, custom), configured flag and a short detail. It never includes keys.

Adding a provider means writing one class and registering it in the provider manager. Nothing else changes.

## Proposed architecture for Atlas as a whole

```mermaid
flowchart TB
    subgraph Front["Frontends"]
        Web["Web app"]
        Phone["Phone / WhatsApp bridge"]
        Desk["Desktop agent (future, needs approval)"]
    end
    Front --> Gateway["Reverse proxy with TLS"]
    Gateway --> Core["atlas-core API"]
    Core --> PG[("PostgreSQL\nchats, memory, agents,\nsettings, audit, candidates")]
    Core --> Prov["Provider layer"]
    Prov --> Claude["Claude (development assistant and\noptional external answers)"]
    Prov --> Local["Ollama / LM Studio / llama.cpp"]
    Prov --> Atlas["Atlas model (future, trained locally)"]
    Core --> Tools["Tools (read-only today)"]
    Core --> Media["Voice, vision, gesture\n(engines not connected yet)"]
    PG --> Export["Export of approved examples (JSONL)"]
    Export --> Train["Offline training and evaluation\n(future, separate machine)"]
    Train --> Atlas
```

Key points:

- Memory lives in the database as user data. It is never mixed into training files.
- Training data comes only from conversations a person has approved.
- Connecting Claude does not train the Atlas model. Claude is an external provider and a development assistant; its answers are used only if someone approves them as training examples.

## Mapping from the old ALTair code

The old code is covered in `ATLAS_AUDIT.md`. The integration plan and endpoint mapping are in `../integration/`. The main mapping:

| Old | New |
|---|---|
| Status endpoint | `GET /v1/health` (open) |
| Chat endpoint | `POST /v1/chat` (token and permission required) |
| Local memory database | `GET/POST/PUT/DELETE /v1/memory` |
| Speech endpoints | `POST /v1/voice` (not connected to an engine yet) |
| Vision endpoints | `POST /v1/vision` (not connected yet) |
| Gesture endpoints | `POST /v1/gesture` (not connected; approval needed) |

## Decisions and trade-offs

- Tables are created at start-up. Migrations (for example Alembic) are a planned step before any schema change in production.
- The rate limiter is in memory, so it is per process. Use one process, or add a shared store later.
- Training candidates are stored in the same database. They are not used unless collection is switched on and a person approves them.
- Agent creation reuses the `settings.write` permission. This is a simplification; a separate permission can be added if you want to separate them.
- The Atlas model is a placeholder that refuses to answer. This is deliberate: it prevents a fake answer from looking like a real model.
