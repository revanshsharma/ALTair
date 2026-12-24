import speech_recognition as sr
import subprocess
import asyncio
import edge_tts
from playsound import playsound 
import sys
import os
import time 
import random
import datetime
import tempfile

async def speak_async(text):
    filename = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as audio_file:
            filename = audio_file.name

        communicate = edge_tts.Communicate(text, "en-US-AriaNeural")
        await communicate.save(filename)
        playsound(filename)
    finally:
        if filename and os.path.exists(filename):
            os.remove(filename)


def speak(text):
    text = (text or "").strip()
    if not text:
        return

    try:
        asyncio.run(speak_async(text))
    except Exception as exc:
        print(f"TTS fallback: {exc}")
        try:
            import pyttsx3

            engine = pyttsx3.init()
            engine.say(text)
            engine.runAndWait()
            engine.stop()
        except Exception as fallback_exc:
            print(f"Could not speak response: {fallback_exc}")

def handle_local_commands(text):
    text = text.lower()

    if "time" in text:
        now = datetime.datetime.now()
        return f"The current time is {now.strftime('%I:%M %p')}."
    
    if "good morning" in text:
        return "Good morning! How can I assist you today? Boss!"
    
    if "good night" in text:
        return "Good night! Sleep well, boss!"
    
    if "what time is it" in text:
        now = datetime.datetime.now()
        return f"The current time is {now.strftime('%I:%M %p')}."
    
    return None

def open_app(app_name):
    app_name = app_name.lower()

    apps = {
        "chrome": r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        "edge": r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "vscode": r"C:\Users\sharm\AppData\Local\Programs\Microsoft VS Code\Code.exe",
        "spotify": r"C:\Users\sharm\AppData\Roaming\Spotify\Spotify.exe",
        "notepad": "notepad.exe",
        "calculator": "calc.exe"
    }

    if app_name in apps:
        try:
            subprocess.Popen(apps[app_name])
            return f"Opening {app_name}"
        except Exception:
            return "Failed to open application"
    else:
        return None


def get_wake_responses():
    hour = datetime.datetime.now().hour
    if hour < 12:
        return [
            "Good morning! How can I assist you?",
            "Morning! What can I do for you?",
            "Hello! How can I help you today?",
            "Good day! What do you need?",
            "Morning, boss! How can I assist you?"
        ]
    elif hour < 18:
        return [
            "Good afternoon! How can I assist you?",
            "Afternoon! What can I do for you?",
            "Hello! How can I help you today?",
            "Good day! What do you need?",
            "Afternoon, boss! How can I assist you?"
        ]
    else:
        return [
            "Good evening! How can I assist you?",
            "Evening! What can I do for you?",
            "Hello! How can I help you today?",
            "Good night! What do you need?",
            "Evening, boss! How can I assist you?"
        ]

wake_responses = [
    "Yes, boss?",
    "How can I assist you?",
    "At your service.",
    "What can I do for you?",
    "Ready when you are.",
    "Here to help!",
    "What do you need, boss?",
    "I'm listening.",
    "How can I help you today?",
    "What can I assist you with?"
]
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from core.atlas_core import ask_atlas

recognizer = sr.Recognizer()

def listen(timeout=5, phrase_time_limit=8):
    try:
        with sr.Microphone() as source:
            recognizer.adjust_for_ambient_noise(source, duration=0.5)
            print("Listening...")
            try:
                audio = recognizer.listen(source, timeout=timeout, phrase_time_limit=phrase_time_limit)
            except sr.WaitTimeoutError:
                return ""
    except Exception as exc:
        print(f"Microphone unavailable: {exc}")
        return ""

    try:
        text = recognizer.recognize_google(audio)
        print("You:", text)
        return text.lower()
    except sr.UnknownValueError:
        return ""
    except sr.RequestError:
        return ""
    except Exception:
        return ""

if __name__ == "__main__":
    while True:
        command = listen()

        if "atlas" in command:
            instruction = command.split("atlas", 1)[1].strip(" ,.!?")

            if not instruction:
                speak(random.choice(wake_responses))
                instruction = listen().lower()

            if not instruction:
                continue

            # --- LOCAL APP COMMAND ---
            if "open" in instruction:
                app = instruction.replace("open", "").strip()
                result = open_app(app)

                if result:
                    speak(result)
                    continue

            # --- OTHERWISE SEND TO LLM ---
            if instruction:
                local_response = handle_local_commands(instruction)
                if local_response:
                    print("Atlas:", local_response)
                    speak(local_response)
                else:
                    atlas_response = ask_atlas(instruction)
                    print("Atlas:", atlas_response)
                    speak(atlas_response)

            time.sleep(1)
