# A.L.T.A.I.R
## Adaptive Learning Tactical Artificial Intelligence & Response

A modular, localhost-only Python FastAPI backend for an AI operating assistant system.  
Inspired by JARVIS. Built to be extensible.

---

## Quick Start

```bash
# 1. Create and activate a virtual environment
python -m venv atlas_env
source atlas_env/bin/activate        # Windows: atlas_env\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Start the server
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
```

Visit **http://127.0.0.1:8000/docs** for the interactive API explorer.

---

## Folder Structure

```
altair-backend/
│
├── api/                        ← FastAPI application
│   ├── main.py                 ← App entry point, middleware, route registration
│   ├── routes/                 ← One file per domain (chat, voice, gesture, system, llm, memory, osint)
│   ├── websocket/              ← WS handlers: /ws/status, /ws/gestures
│   ├── middleware/             ← Logging + localhost-only security guard
│   ├── schemas/                ← Pydantic request/response models
│   └── dependencies/           ← FastAPI dependency injection (singleton providers)
│
├── core/                       ← System-wide infrastructure
│   ├── atlas_core.py           ← Main orchestrator — extends your existing file
│   ├── config.py               ← All settings (override via .env)
│   ├── logger.py               ← Centralised logging (console + rotating file)
│   ├── permissions.py          ← Capability tiers (READ_ONLY → SYSTEM)
│   ├── tool_router.py          ← Tool registry with whitelist enforcement
│   └── state_manager.py        ← Live subsystem state + pub/sub notifications
│
├── voice/                      ← Voice pipeline
│   ├── voice_core.py           ← Backward-compatible integration shim
│   ├── speech_pipeline.py      ← STT → intent → LLM → TTS pipeline
│   ├── tts_engine.py           ← pyttsx3 TTS (pluggable backend)
│   └── wakeword.py             ← Wake-word listener (SpeechRecognition / Porcupine hook)
│
├── vision/                     ← Computer vision
│   ├── hand_control.py         ← Your existing file (preserved)
│   ├── gesture_engine.py       ← Gesture → OS action dispatcher
│   ├── cursor_controller.py    ← Async pyautogui cursor wrapper
│   └── tracking.py             ← MediaPipe hand landmark tracker (background thread)
│
├── Gestures/                   ← Gesture classification
│   ├── gesture_router.py       ← Landmark → gesture name classifier
│   ├── gesture_actions.py      ← Named action handlers (click, scroll, drag, etc.)
│   └── gesture_states.py       ← Hold/drag state machine
│
├── LLM/                        ← Language model subsystem
│   ├── llm_manager.py          ← Unified provider manager
│   ├── providers/
│   │   ├── ollama_provider.py      ← Ollama HTTP API
│   │   ├── lmstudio_provider.py    ← LM Studio (OpenAI-compatible)
│   │   └── llamacpp_provider.py    ← llama.cpp server (OpenAI-compatible)
│   ├── memory_context.py       ← Formats conversation history for LLM context
│   └── prompt_router.py        ← Intent classification → tool routing
│
├── Memory/                     ← Persistent memory
│   ├── memory_manager.py       ← High-level async memory API
│   ├── conversation_store.py   ← Session-based conversation log
│   ├── embeddings.py           ← Embedding engine stub (plug in nomic-embed-text)
│   └── sqlite_memory.py        ← SQLite storage layer
│
├── Osint/                      ← Open-source intelligence tools
│   ├── search_engine.py        ← DuckDuckGo HTML scraper (no API key)
│   ├── web_lookup.py           ← URL/identifier fetcher + text extractor
│   ├── profile_lookup.py       ← Multi-platform profile aggregator
│   └── geolocation.py          ← IP/hostname geolocation via ip-api.com
│
├── Automation/                 ← Task and workflow automation
│   ├── task_manager.py         ← Async task queue with status tracking
│   ├── scheduler.py            ← Interval job scheduler (asyncio-based)
│   ├── workflow_engine.py      ← Named multi-step workflow executor
│   └── triggers.py             ← Event → handler registry
│
├── tools/                      ← OS-level tools (all pass through security filter)
│   ├── app_launcher.py         ← Open apps and URLs
│   ├── system_tools.py         ← Volume control + telemetry (CPU/RAM/disk/battery)
│   ├── clipboard_tools.py      ← Read/write system clipboard
│   ├── file_tools.py           ← Sandboxed file read/write in data/
│   ├── browser_tools.py        ← Open URLs, fetch page text
│   └── media_tools.py          ← Play/pause, next/prev track, screenshot
│
├── security/                   ← Security boundary layer
│   ├── command_filter.py       ← Tool + app whitelist (the AI-to-OS boundary)
│   ├── validator.py            ← URL, path, and input validators
│   ├── permissions.py          ← Re-export of core.permissions
│   ├── sandbox.py              ← Execution sandbox architecture (stub → replace)
│   └── rate_limiter.py         ← Sliding-window in-memory rate limiter
│
├── data/
│   ├── logs/                   ← Rotating log files
│   ├── configs/                ← .env and config files
│   ├── memory/                 ← SQLite database
│   └── cache/                  ← Screenshots, temp files
│
├── tests/
│   ├── test_health.py          ← Startup / health check tests
│   └── ...                     ← Add per-module tests here
│
└── requirements.txt
```

---

## Configuration

All settings live in `core/config.py` and can be overridden via environment variables  
or a `.env` file at `data/configs/.env`.

| Variable | Default | Description |
|---|---|---|
| `HOST` | `127.0.0.1` | Bind address — keep localhost |
| `PORT` | `8000` | Server port |
| `DEBUG` | `false` | Enable uvicorn auto-reload |
| `DEFAULT_LLM_PROVIDER` | `ollama` | `ollama` / `lmstudio` / `llamacpp` |
| `DEFAULT_MODEL` | `llama3` | Model name to load at startup |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Ollama API endpoint |
| `LMSTUDIO_BASE_URL` | `http://127.0.0.1:1234` | LM Studio endpoint |
| `LLAMACPP_BASE_URL` | `http://127.0.0.1:8080` | llama.cpp server endpoint |
| `WAKE_WORD` | `altair` | Wake-word trigger string |
| `SQLITE_PATH` | `data/memory/altair.db` | Conversation + memory database |
| `LOCALHOST_ONLY` | `true` | Block non-localhost requests |

---

## API Reference

### Chat

```bash
# Standard chat
curl -X POST http://127.0.0.1:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is the weather like today?", "session_id": "abc123"}'

# Streaming chat (SSE)
curl -X POST http://127.0.0.1:8000/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"message": "Explain quantum computing", "stream": true}'
```

### Voice

```bash
# Process a text command through the voice pipeline
curl -X POST http://127.0.0.1:8000/voice/process \
  -H "Content-Type: application/json" \
  -d '{"text_input": "Open Chrome", "session_id": "abc123"}'

# Text-to-speech
curl -X POST http://127.0.0.1:8000/voice/tts \
  -H "Content-Type: application/json" \
  -d '{"text": "A.L.T.A.I.R online and ready."}'
```

### Gesture

```bash
# Dispatch a gesture action
curl -X POST http://127.0.0.1:8000/gesture/action \
  -H "Content-Type: application/json" \
  -d '{"gesture": "pinch_click", "confidence": 0.92, "x": 0.5, "y": 0.5}'

# Pause gesture tracking
curl -X POST "http://127.0.0.1:8000/gesture/pause?paused=true"
```

### System

```bash
# Get live telemetry
curl http://127.0.0.1:8000/system/status

# Open an application
curl -X POST http://127.0.0.1:8000/system/open-app \
  -H "Content-Type: application/json" \
  -d '{"app_name": "Chrome"}'

# Open a URL
curl -X POST http://127.0.0.1:8000/system/open-url \
  -H "Content-Type: application/json" \
  -d '{"url": "https://github.com"}'

# Set volume
curl -X POST http://127.0.0.1:8000/system/volume \
  -H "Content-Type: application/json" \
  -d '{"level": 50}'
```

### LLM

```bash
# List available models
curl http://127.0.0.1:8000/llm/models

# Switch provider and model
curl -X POST http://127.0.0.1:8000/llm/switch \
  -H "Content-Type: application/json" \
  -d '{"provider": "ollama", "model": "mistral"}'
```

### Memory

```bash
# Get conversation history
curl "http://127.0.0.1:8000/memory/history?session_id=abc123&limit=20"

# Store a memory
curl -X POST http://127.0.0.1:8000/memory/store \
  -H "Content-Type: application/json" \
  -d '{"content": "User prefers dark mode", "session_id": "abc123", "tags": ["preferences"], "permanent": true}'

# Search memory
curl -X POST http://127.0.0.1:8000/memory/search \
  -H "Content-Type: application/json" \
  -d '{"query": "dark mode", "limit": 5}'
```

---

## WebSocket Examples

### System Status Stream

```javascript
const ws = new WebSocket("ws://127.0.0.1:8000/ws/status");

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === "telemetry") {
    console.log("CPU:", data.system.cpu_percent);
    console.log("Voice:", data.altair.voice);
  }
};

// Keep-alive
setInterval(() => ws.send("ping"), 30000);
```

### Gesture Event Stream

```javascript
const ws = new WebSocket("ws://127.0.0.1:8000/ws/gestures");

ws.onmessage = (event) => {
  const gesture = JSON.parse(event.data);
  // { type: "gesture", gesture: "pinch_click", confidence: 0.94, x: 0.5, y: 0.5, action: "left_click" }
  console.log("Gesture detected:", gesture.gesture, "→", gesture.action);
};
```

---

## Integrating with Your Existing Project

### Integrating into ALTair/

Copy the `altair-backend/` contents into your existing `ALTair/` directory:

```bash
cp -r altair-backend/api      ALTair/
cp -r altair-backend/core     ALTair/
cp -r altair-backend/LLM      ALTair/
cp -r altair-backend/Memory   ALTair/
cp -r altair-backend/Gestures ALTair/
cp -r altair-backend/Osint    ALTair/
cp -r altair-backend/Automation ALTair/
cp -r altair-backend/tools    ALTair/
cp -r altair-backend/security ALTair/
cp -r altair-backend/data     ALTair/
cp    altair-backend/requirements.txt ALTair/
```

Your existing `core/atlas_core.py` and `voice/voice_core.py` are extended, not replaced.  
The new files import your existing modules and build on top of them.

### Gesture Engine Hook

Connect the gesture engine to your existing `vision/hand_control.py`:

```python
# In vision/hand_control.py, add at the top:
from vision.gesture_engine import GestureEngine
from Gestures.gesture_router import classify

engine = GestureEngine()

# In your frame processing loop, add:
gesture = classify(landmarks)
if gesture:
    import asyncio
    asyncio.run(engine.dispatch(gesture, x=norm_x, y=norm_y, confidence=conf))
```

---

## Security Architecture

```
User / LLM
    ↓
PromptRouter (intent classification)
    ↓
ToolRouter (whitelist check)
    ↓
CommandFilter (tool + arg validation)
    ↓
Tools (app_launcher, system_tools, etc.)
    ↓
OS
```

Key principles:
- **Localhost-only**: `SecurityMiddleware` blocks all non-127.0.0.1 requests
- **Tool whitelist**: Only explicitly registered tools can be invoked
- **App whitelist**: Only whitelisted app names can be launched
- **Blocked patterns**: Shell injection strings are detected and rejected
- **Sandbox stub**: `security/sandbox.py` provides the architecture for future sandboxed execution
- **No unrestricted shell**: There is no `os.system()` or `subprocess.run(user_input)` anywhere

---

## Running Tests

```bash
pytest tests/ -v
```

---

## Extending A.L.T.A.I.R

### Add a new tool

```python
# 1. Implement it in tools/
async def my_tool(param: str) -> str:
    return f"Did: {param}"

# 2. Register it in core/atlas_core.py _register_tools()
tool_router.register("my.tool", my_tool, description="Does something")

# 3. Add it to the whitelist in security/command_filter.py
_ALLOWED_TOOLS.add("my.tool")
```

### Add a new API route

```python
# 1. Create api/routes/my_module.py
# 2. Include it in api/main.py:
from api.routes import my_module
app.include_router(my_module.router, prefix="/my-module", tags=["My Module"])
```

### Add a new LLM provider

```python
# 1. Create LLM/providers/my_provider.py implementing:
#    - list_models() -> List[LLMModel]
#    - generate(prompt, model, system_prompt, context) -> str
#    - stream(prompt, model, system_prompt, context) -> AsyncGenerator[str, None]

# 2. Register it in LLM/llm_manager.py:
_PROVIDERS["myprovider"] = MyProvider
```
