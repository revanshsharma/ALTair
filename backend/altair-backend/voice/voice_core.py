"""
A.L.T.A.I.R — Voice core (backward-compatible integration point).

This file extends the existing voice/voice_core.py from the ALTair project.
Import from here to access the full speech pipeline alongside legacy code.
"""

from voice.speech_pipeline import SpeechPipeline
from voice.tts_engine import TTSEngine
from voice.wakeword import WakeWordDetector

__all__ = ["SpeechPipeline", "TTSEngine", "WakeWordDetector"]
