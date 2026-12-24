import asyncio
import os
import sys

import edge_tts

async def main():
    text = "This is a quick Atlas voice test."
    communicate = edge_tts.Communicate(text, "en-US-AriaNeural")
    await communicate.save("test_response.mp3")
    print("saved test_response.mp3:", os.path.exists("test_response.mp3"))

if __name__ == "__main__":
    asyncio.run(main())
