"""
Shared FastAPI dependency providers.

Singleton instances are created on first access and reused across requests.
"""

from functools import lru_cache

from LLM.llm_manager import LLMManager
from Memory.memory_manager import MemoryManager
from voice.speech_pipeline import SpeechPipeline
from vision.gesture_engine import GestureEngine


@lru_cache(maxsize=1)
def _llm_manager() -> LLMManager:
    return LLMManager()


@lru_cache(maxsize=1)
def _memory_manager() -> MemoryManager:
    return MemoryManager()


@lru_cache(maxsize=1)
def _speech_pipeline() -> SpeechPipeline:
    return SpeechPipeline()


@lru_cache(maxsize=1)
def _gesture_engine() -> GestureEngine:
    return GestureEngine()


def get_llm_manager() -> LLMManager:
    """FastAPI dependency: returns the singleton LLMManager."""
    return _llm_manager()


def get_memory_manager() -> MemoryManager:
    """FastAPI dependency: returns the singleton MemoryManager."""
    return _memory_manager()


def get_voice_pipeline() -> SpeechPipeline:
    """FastAPI dependency: returns the singleton SpeechPipeline."""
    return _speech_pipeline()


def get_gesture_engine() -> GestureEngine:
    """FastAPI dependency: returns the singleton GestureEngine."""
    return _gesture_engine()
