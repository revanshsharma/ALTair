# Deployment

Status: the Dockerfile and docker-compose file are written but have not been built or run yet, because Docker was not available in the build environment. The steps below are what they are meant to do. Test them on your machine first.

## What you need

- A machine with Docker and Docker Compose (for example a small Linux server or your own computer).
- An access token for the API (generate one, see below).
- A model server if you want local answers: Ollama (recommended to start), or LM Studio or llama.cpp.
- Optional: an Anthropic API key and a model name, if you want Claude.
- A TLS reverse proxy (Caddy, nginx or similar) if the API is reachable from outside your network. Do not expose port 8080 directly to the internet.

## Generate the access token

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Put the result in `.env` as `API_TOKEN=...`. Do not share it, do not put it in frontend code, and do not commit `.env`.

## Configure

```bash
cp .env.example .env
```

Edit `.env`:

- `API_TOKEN`: required.
- `POSTGRES_PASSWORD`: required for Compose. Choose a long random value.
- `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`: only if you want Claude. Both are needed.
- `OLLAMA_BASE_URL`: the default in Compose points to Ollama on the host (`http://host.docker.internal:11434`). Ollama must listen where Docker can reach it.
- `CORS_ORIGINS`: only the exact origins of your frontend, as a JSON list, for example `["https://atlas.example.com"]`.
- `PERMISSIONS`: leave the default unless you have approved more.

## Run with Docker Compose (PostgreSQL included)

```bash
cd atlas-core
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:8080/v1/health
```

The compose file starts:

- `db`: PostgreSQL 16 with a named volume `atlas-db`. It is only used inside the compose network.
- `api`: the Atlas Core service on `127.0.0.1:8080`. It waits until the database is healthy.

The API runs as a non-root user and checks its own health at `/v1/health`.

Stop it with `docker compose down`. Add `-v` only if you want to delete the database as well. That is destructive and cannot be undone.

## Run without Docker

```bash
cd atlas-core
python3.13 -m venv .venv
.venv/bin/pip install -r requirements.txt
export DATABASE_URL="postgresql+psycopg://atlas:CHANGE_ME@127.0.0.1:5432/atlas"
export API_TOKEN="..."   # from the step above
.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8080
```

Use a PostgreSQL database you have created. SQLite (`sqlite:///./data/atlas.db`) works for a single-user trial.

## Reverse proxy

Put a TLS proxy in front, forwarding to `127.0.0.1:8080`. Pass the `Authorization` header through unchanged. Example Caddy site block:

```
atlas.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

## Backups

Back up the PostgreSQL database regularly (for example `pg_dump`). It holds chats, memory, agents, settings, the audit log and any training candidates.

## Model servers

- Ollama: install it, pull a model (for example `ollama pull llama3`), and keep it running. Atlas Core uses `DEFAULT_MODEL` unless a model is named in the request or stored in settings.
- LM Studio or llama.cpp: start the OpenAI-compatible server and set `OPENAI_COMPAT_BASE_URL`, `OPENAI_COMPAT_MODEL` and, if you set one, `OPENAI_COMPAT_API_KEY`.
- Claude: set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`. Until both are set, Claude answers with a clear "not set up" message and makes no call.

## Checks before you trust it

1. `GET /v1/health` returns `"database": "ok"`.
2. A request without the token returns 401.
3. `POST /v1/chat` returns an answer when your model server is running, or a clear 502 when it is not.
4. Restart the service and check that `GET /v1/settings` still shows your provider choice.

## Known gaps for production

- PostgreSQL path not yet exercised in this environment. Run the test suite against it before relying on it.
- Docker image not yet built here.
- No database migrations yet.
- Rate limiting is per container.
- No built-in logging to a central service.
