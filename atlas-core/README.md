# Atlas Core

Atlas Core is the new, independent backend for Atlas. It is a Python service (FastAPI) with its own database for chats, memory, agents and settings. It talks to model providers through one small interface, so the same app can use Claude, a local model through Ollama, an OpenAI-compatible local server such as LM Studio or llama.cpp, or the placeholder Atlas model.

Status at a glance:

- The API, memory, agents, settings, audit log, permissions, rate limiting and training-candidate review work and are covered by tests.
- The Atlas model itself is not trained yet. The `atlas_custom` provider is an honest placeholder that answers with a clear "not trained yet" message.
- Voice audio, vision, and gesture control are routed and permission-checked but not connected to any engine yet. They return clear "not configured" answers.
- Tested on SQLite. The PostgreSQL path is the default configuration but has not been run against a live PostgreSQL server yet.

Read the rest in `docs/`:

- `docs/API.md` - every endpoint, request and response shape, errors, permissions
- `docs/ARCHITECTURE.md` - current and proposed architecture
- `docs/DEPLOYMENT.md` - Docker, Postgres, running it on a server
- `docs/TRAINING_AND_MEMORY.md` - memory design and the future training pipeline

## Quick start (local, SQLite)

Requirements: Python 3.13 (the version used for testing and in the Docker image).

```bash
cd atlas-core
python -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env          # then edit .env, see below
export DATABASE_URL=sqlite:///./data/atlas.db
export API_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
mkdir -p data
.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8080
```

Keep `API_TOKEN` secret. Every protected route needs it as `Authorization: Bearer <token>`. If `API_TOKEN` is empty the protected routes refuse all requests (503), by design.

Check that it is up:

```bash
curl http://127.0.0.1:8080/v1/health
```

## Configuration

All settings come from environment variables or the `.env` file. `.env.example` lists every variable with a comment. The important ones:

| Variable | Purpose |
|---|---|
| `API_TOKEN` | Access token for all protected routes. Required. Never commit it. |
| `DATABASE_URL` | PostgreSQL by default. `sqlite:///...` for local tests. |
| `DEFAULT_PROVIDER`, `DEFAULT_MODEL` | Provider and model used when a chat request does not choose one. Default `ollama` / `llama3`. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Claude. Both must be set before Claude is usable. There is no default model. |
| `OLLAMA_BASE_URL` | Where Ollama runs. Default `http://127.0.0.1:11434`. |
| `OPENAI_COMPAT_BASE_URL`, `OPENAI_COMPAT_API_KEY`, `OPENAI_COMPAT_MODEL` | LM Studio, llama.cpp server or any OpenAI-style server. |
| `PERMISSIONS` | Comma-separated list of what the API may do. See `docs/API.md`. Default: `chat,memory.read,memory.write,settings.write`. |
| `CORS_ORIGINS` | JSON list of allowed browser origins. Empty by default. |
| `RATE_LIMIT_PER_MINUTE` | Requests per minute per caller. Default 60. |
| `COLLECT_TRAINING_CANDIDATES` | `false` by default. When `true`, chat replies are stored as pending training candidates for review. |

Secrets are never returned by any endpoint, and provider keys are only sent in request headers to that provider.

## Running the tests

```bash
cd atlas-core
.venv/bin/python -m pytest -o addopts="" -p no:warnings -q
```

The `-o addopts=""` part turns off the quiet setting in `pytest.ini` so the summary line is printed. The tests use fake Claude, Ollama and OpenAI-style servers, so they need no keys and no running model. They use a temporary SQLite file.

Lint check (optional):

```bash
.venv/bin/python -m pyflakes app scripts tests
```

Known harmless warnings: one pyflakes note in `app/database/session.py` about a side-effect import that is intentional, and a deprecation notice from the test client library about the HTTP client.

## Project layout

```
app/
  main.py              app factory, middleware, router wiring
  config.py            settings from environment
  deps.py              database session, provider registry, settings dependencies
  api/                 HTTP routes (chat, memory, agents, tools, voice, vision, gesture, settings, health)
  core/                errors, token check, permissions, rate limiting, prompts, context building, chat orchestration
  database/            engine, sessions, table creation
  intelligence/        provider interface and Claude, Ollama, OpenAI-compatible, Atlas placeholder
  memory/              memory storage, retrieval, manager
  models/              database tables
  schemas/             request and response shapes with validation
  services/            tools registry, training candidate review and export
scripts/export_training.py   command-line export of approved examples
tests/                 pytest suite
docs/                  documentation
```

## What is not finished

See `docs/API.md` section "Incomplete features" and `docs/ARCHITECTURE.md`. In short:

- Atlas model: not trained. Placeholder only.
- Voice: no speech-to-text or text-to-speech engine connected.
- Vision: no image understanding connected.
- Gesture: routed and permission-checked, but no control of the computer. This is deliberate until it is approved.
- Database schema: tables are created on start. Proper migrations are not set up yet.
- Rate limiting is per process. If you run several copies behind a load balancer, the limit is per copy.
- PostgreSQL and Docker have not been run in this environment yet. See `docs/DEPLOYMENT.md`.
