import requests
import os

BACKEND_URL = os.getenv("ALTAIR_BACKEND_URL", "http://127.0.0.1:8000").rstrip("/")
OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("ALTAIR_OLLAMA_MODEL", os.getenv("DEFAULT_MODEL", "llama3"))
SESSION_ID = os.getenv("ALTAIR_SESSION_ID", "desktop-voice")

SYSTEM_PROMPT = (
    "You are A.L.T.A.I.R, the user's local voice assistant. "
    "Answer naturally for speech: be concise, helpful, and conversational. "
    "Use the supplied conversation history to stay consistent."
)

def ask_atlas(prompt):
    prompt = (prompt or "").strip()
    if not prompt:
        return "I didn't catch that."

    # Prefer the voice pipeline because it attaches memory and returns voice-ready text.
    voice_payload = {
        "text_input": prompt,
        "session_id": SESSION_ID,
        "synthesize_response": False,
    }
    try:
        response = requests.post(
            f"{BACKEND_URL}/voice/process",
            json=voice_payload,
            timeout=120,
        )
        response.raise_for_status()
        data = response.json()
        reply = data.get("response_text")
        if reply:
            return reply.strip()
    except requests.RequestException:
        pass

    # Fall back to chat, which also stores and retrieves conversation memory.
    chat_payload = {
        "message": prompt,
        "session_id": SESSION_ID,
        "include_memory": True,
        "system_prompt": SYSTEM_PROMPT,
    }
    try:
        response = requests.post(
            f"{BACKEND_URL}/chat",
            json=chat_payload,
            timeout=120,
        )
        response.raise_for_status()
        data = response.json()
        reply = data.get("reply")
        if reply:
            return reply.strip()
    except requests.RequestException:
        pass

    payload = {
        "prompt": prompt,
        "system_prompt": SYSTEM_PROMPT,
        "stream": False,
        "max_tokens": 512,
        "temperature": 0.7,
    }

    try:
        response = requests.post(f"{BACKEND_URL}/llm/generate", json=payload, timeout=120)
        response.raise_for_status()
        data = response.json()

        # backend returns {"reply": ..., "provider": ..., "model": ...}
        reply = data.get("reply")
        if reply:
            return reply
    except requests.RequestException:
        pass

    # Last local fallback: talk to Ollama directly if the FastAPI backend is not up.
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": prompt},
    ]
    try:
        response = requests.post(
            f"{OLLAMA_URL}/api/chat",
            json={"model": OLLAMA_MODEL, "messages": messages, "stream": False},
            timeout=120,
        )
        response.raise_for_status()
        data = response.json()
        reply = data.get("message", {}).get("content")
        if reply:
            return reply.strip()
    except requests.RequestException:
        pass

    try:
        response = requests.post(
            f"{OLLAMA_URL}/api/generate",
            json={
                "model": OLLAMA_MODEL,
                "prompt": f"{SYSTEM_PROMPT}\n\nUser: {prompt}\nA.L.T.A.I.R:",
                "stream": False,
            },
            timeout=120,
        )
        response.raise_for_status()
        data = response.json()
        reply = data.get("response")
        if reply:
            return reply.strip()
    except requests.RequestException:
        pass

    return "I am listening, but the local LLM backend is not reachable right now."

if __name__ == "__main__":
    while True:
        user_input = input("You: ")
        reply = ask_atlas(user_input)
        print("Atlas:", reply)
