"""
A.L.T.A.I.R — Sandbox Architecture.

Placeholder and framework for future sandboxed execution.

The sandbox provides an isolation boundary for any code or shell commands
that A.L.T.A.I.R might need to execute in the future — keeping the AI
reasoning layer fully separated from direct OS execution.

Current state: Architecture and interfaces are defined.
             Concrete sandboxing (containers, VMs, nsjail) is a future milestone.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, Optional

from core.logger import get_logger

logger = get_logger(__name__)


class SandboxResult:
    """Result from a sandboxed execution."""

    def __init__(
        self,
        success: bool,
        output: str = "",
        error: str = "",
        exit_code: int = 0,
    ) -> None:
        self.success = success
        self.output = output
        self.error = error
        self.exit_code = exit_code

    def to_dict(self) -> Dict[str, Any]:
        return {
            "success": self.success,
            "output": self.output,
            "error": self.error,
            "exit_code": self.exit_code,
        }


class BaseSandbox(ABC):
    """Abstract sandbox interface."""

    @abstractmethod
    async def execute(self, command: str, timeout: float = 10.0) -> SandboxResult:
        """Execute a command inside the sandbox and return the result."""
        ...

    @abstractmethod
    async def reset(self) -> None:
        """Reset the sandbox to a clean state."""
        ...


class NoopSandbox(BaseSandbox):
    """
    Stub sandbox — logs the execution request but does NOT run anything.

    Replace with a real sandboxed implementation (subprocess with resource limits,
    Docker container, firejail, etc.) before enabling command execution.
    """

    async def execute(self, command: str, timeout: float = 10.0) -> SandboxResult:
        logger.warning(
            "NoopSandbox.execute() called — execution is disabled. Command: %s",
            command[:200],
        )
        return SandboxResult(
            success=False,
            error="Execution sandbox is not yet implemented. Command execution is disabled.",
            exit_code=1,
        )

    async def reset(self) -> None:
        logger.debug("NoopSandbox.reset() called (no-op)")


# Active sandbox instance — replace with a concrete implementation when ready
sandbox: BaseSandbox = NoopSandbox()
