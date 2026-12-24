"""
A.L.T.A.I.R — Memory context injection for LLM prompts.

Formats stored conversation history into the message array
that LLM providers expect.
"""

from typing import Any, Dict, List, Optional

from core.logger import get_logger

logger = get_logger(__name__)

_DEFAULT_SYSTEM = (
    "You are A.L.T.A.I.R — an Adaptive Learning Tactical Artificial Intelligence & Response system. "
    "You assist the user with tasks, answer questions, and control their computer through a modular "
    "tool system. Be concise, precise, and proactive. Refer to yourself as A.L.T.A.I.R."
)


def build_context(
    history: List[Dict[str, Any]],
    system_prompt: Optional[str] = None,
    max_entries: int = 20,
) -> List[Dict[str, str]]:
    """
    Convert stored memory history into an LLM message array.

    Args:
        history:      List of memory entries with 'role' and 'content' keys.
        system_prompt: Optional override for the system message.
        max_entries:  Cap on how many history entries to include (most recent).

    Returns:
        A list of {"role": ..., "content": ...} dicts ready for any provider.
    """
    messages: List[Dict[str, str]] = []

    system = system_prompt or _DEFAULT_SYSTEM
    messages.append({"role": "system", "content": system})

    # Trim to most recent entries
    trimmed = history[-max_entries:] if len(history) > max_entries else history

    for entry in trimmed:
        role = entry.get("role", "user")
        content = entry.get("content", "")
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content})

    return messages
