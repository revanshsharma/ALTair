"""
A.L.T.A.I.R — System Tools.

Provides async wrappers for system-level operations:
volume control, telemetry (CPU/RAM/disk/battery/network), etc.
"""

import asyncio
import time
from typing import Optional

import psutil

from api.schemas.system import SystemStatusResponse
from core.logger import get_logger

logger = get_logger(__name__)

_START_TIME = time.time()


class SystemTools:
    """OS-level system control and monitoring utilities."""

    async def get_status(self) -> SystemStatusResponse:
        """Return a live snapshot of system resource usage."""
        return await asyncio.to_thread(self._collect_status)

    async def set_volume(self, level: int, mute: Optional[bool] = None) -> str:
        """
        Set system volume level (0–100).

        Platform support:
          - Windows: uses `pycaw` or `nircmd`
          - macOS:   uses `osascript`
          - Linux:   uses `amixer` / `pactl`
        """
        try:
            await asyncio.to_thread(self._set_volume_impl, level, mute)
            return f"Volume set to {level}" + (" (muted)" if mute else "")
        except Exception as exc:
            logger.error("Volume control failed: %s", exc)
            raise

    def _collect_status(self) -> SystemStatusResponse:
        cpu = psutil.cpu_percent(interval=0.1)
        ram = psutil.virtual_memory()
        disk = psutil.disk_usage("/")
        net = psutil.net_io_counters()
        battery = psutil.sensors_battery()

        return SystemStatusResponse(
            cpu_percent=cpu,
            ram_percent=ram.percent,
            ram_used_gb=round(ram.used / 1e9, 2),
            ram_total_gb=round(ram.total / 1e9, 2),
            disk_percent=disk.percent,
            disk_used_gb=round(disk.used / 1e9, 2),
            disk_total_gb=round(disk.total / 1e9, 2),
            battery_percent=battery.percent if battery else None,
            battery_plugged=battery.power_plugged if battery else None,
            network_sent_mb=round(net.bytes_sent / 1e6, 2),
            network_recv_mb=round(net.bytes_recv / 1e6, 2),
            gpu_percent=None,  # Plug in GPUtil or pynvml here
            uptime_seconds=round(time.time() - _START_TIME, 1),
        )

    def _set_volume_impl(self, level: int, mute: Optional[bool]) -> None:
        import platform
        import subprocess

        os_name = platform.system()
        if os_name == "Darwin":
            if mute:
                subprocess.run(["osascript", "-e", "set volume output muted true"], check=False)
            else:
                subprocess.run(["osascript", "-e", f"set volume output volume {level}"], check=False)
        elif os_name == "Linux":
            if mute is True:
                subprocess.run(["amixer", "-q", "set", "Master", "mute"], check=False)
            elif mute is False:
                subprocess.run(["amixer", "-q", "set", "Master", "unmute"], check=False)
            else:
                subprocess.run(["amixer", "-q", "set", "Master", f"{level}%"], check=False)
        elif os_name == "Windows":
            # Requires nircmd on PATH — adjust as needed
            subprocess.run(["nircmd", "setsysvolume", str(int(level / 100 * 65535))], check=False)
        else:
            logger.warning("Volume control not implemented for %s", os_name)
