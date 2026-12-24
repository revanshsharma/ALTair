import asyncio
from core.atlas_core import atlas

async def main():
    try:
        await atlas.startup()
        response = await atlas.process('Hello test')
        print(response)
    finally:
        await atlas.shutdown()

if __name__ == '__main__':
    asyncio.run(main())
