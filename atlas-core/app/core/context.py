"""Builds what a model sees: system instructions, long-term memory and short-term history.

Short-term history is provider-independent: it is plain role/content pairs
stored in our own database, so switching models keeps the conversation.
"""

from __future__ import annotations


def build_system(base: str, memories: list[str], agent_prompt: str = "") -> str:
    parts = [base]
    if agent_prompt.strip():
        parts.append(agent_prompt.strip())
    if memories:
        lines = "\n".join(f"- {m}" for m in memories)
        parts.append(f"Saved notes about the user (use only if relevant):\n{lines}")
    return "\n\n".join(parts)


def build_messages(history: list[dict], user_message: str, *, turns: int, char_budget: int) -> list[dict]:
    """Keep the newest turns that fit the character budget, then add the new message.

    Many providers require the first message to be from the user, so leading
    assistant messages are dropped.
    """
    recent = history[-(turns * 2):] if turns > 0 else []
    kept: list[dict] = []
    used = len(user_message)
    for msg in reversed(recent):
        used += len(msg["content"])
        if used > char_budget:
            break
        kept.append(msg)
    kept.reverse()
    while kept and kept[0]["role"] != "user":
        kept.pop(0)
    kept.append({"role": "user", "content": user_message})
    return kept
