"""
A.L.T.A.I.R — Global state manager.
Tracks the live state of all subsystems in a thread-safe, async-aware way.
"""

import asyncio
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, Optional

from core.logger import get_logger

logger = get_logger(__name__)


class SubsystemStatus(str, Enum):
    OFFLINE = "offline"
    INITIALIZING = "initializing"
    ONLINE = "online"
    ERROR = "error"
    PAUSED = "paused"


@dataclass
class SystemState:
    """Live state snapshot for A.L.T.A.I.R."""

    voice: SubsystemStatus = SubsystemStatus.OFFLINE
    gesture: SubsystemStatus = SubsystemStatus.OFFLINE
    llm: SubsystemStatus = SubsystemStatus.OFFLINE
    memory: SubsystemStatus = SubsystemStatus.OFFLINE
    automation: SubsystemStatus = SubsystemStatus.OFFLINE
    active_llm_provider: str = "none"
    active_llm_model: str = "none"
    listening: bool = False
    gesture_paused: bool = False
    session_id: Optional[str] = None
    extra: Dict[str, Any] = field(default_factory=dict)


class StateManager:
    """Manages and broadcasts live system state."""

    def __init__(self) -> None:
        self._state = SystemState()
        self._lock = asyncio.Lock()
        self._subscribers: list = []

    async def initialize(self) -> None:
        """Initialise state on app startup."""
        async with self._lock:
            self._state.memory = SubsystemStatus.INITIALIZING
        logger.info("StateManager initialised.")

    async def shutdown(self) -> None:
        """Clean up on app shutdown."""
        async with self._lock:
            self._state.voice = SubsystemStatus.OFFLINE
            self._state.gesture = SubsystemStatus.OFFLINE
            self._state.llm = SubsystemStatus.OFFLINE
            self._state.memory = SubsystemStatus.OFFLINE
        logger.info("StateManager shutdown complete.")

    async def get_state(self) -> SystemState:
        """Return a copy of the current state."""
        async with self._lock:
            return self._state

    async def update(self, **kwargs: Any) -> None:
        """Update one or more state fields and notify subscribers."""
        async with self._lock:
            for key, value in kwargs.items():
                if hasattr(self._state, key):
                    setattr(self._state, key, value)
                else:
                    self._state.extra[key] = value
        await self._notify_subscribers()

    def subscribe(self, callback) -> None:
        """Subscribe to state change notifications."""
        self._subscribers.append(callback)

    def unsubscribe(self, callback) -> None:
        """Unsubscribe from state change notifications."""
        self._subscribers = [s for s in self._subscribers if s != callback]

    async def _notify_subscribers(self) -> None:
        """Notify all subscribers of a state change."""
        state = self._state
        for cb in list(self._subscribers):
            try:
                if asyncio.iscoroutinefunction(cb):
                    await cb(state)
                else:
                    cb(state)
            except Exception as exc:
                logger.warning("State subscriber error: %s", exc)


state_manager = StateManager()
