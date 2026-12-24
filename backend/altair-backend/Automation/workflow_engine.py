"""
A.L.T.A.I.R — Workflow Engine.

Executes named workflows — sequences of steps that chain tool calls,
LLM prompts, and system actions together.
"""

import asyncio
from dataclasses import dataclass
from typing import Any, Callable, Dict, List, Optional

from core.logger import get_logger
from core.tool_router import tool_router

logger = get_logger(__name__)


@dataclass
class WorkflowStep:
    """A single step in a workflow."""
    name: str
    tool: str
    args: Dict[str, Any]
    condition: Optional[Callable[[Any], bool]] = None


@dataclass
class Workflow:
    """A named sequence of steps."""
    id: str
    name: str
    steps: List[WorkflowStep]
    description: str = ""


class WorkflowEngine:
    """
    Executes registered workflows step by step.

    Each step calls a registered tool via the tool router.
    Step results are passed to subsequent steps if referenced.
    """

    def __init__(self) -> None:
        self._workflows: Dict[str, Workflow] = {}

    def register(self, workflow: Workflow) -> None:
        """Register a workflow definition."""
        self._workflows[workflow.id] = workflow
        logger.info("Workflow registered: '%s'", workflow.name)

    def list_workflows(self) -> List[Dict[str, Any]]:
        return [
            {"id": w.id, "name": w.name, "description": w.description, "steps": len(w.steps)}
            for w in self._workflows.values()
        ]

    async def run(self, workflow_id: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Execute a workflow by ID.

        Args:
            workflow_id: The workflow to run.
            context:     Optional initial context dict passed to the first step.

        Returns:
            A dict mapping step names to their results.
        """
        workflow = self._workflows.get(workflow_id)
        if not workflow:
            raise ValueError(f"Unknown workflow: '{workflow_id}'")

        logger.info("Running workflow: '%s'", workflow.name)
        results: Dict[str, Any] = {}
        ctx = context or {}

        for step in workflow.steps:
            if step.condition and not step.condition(ctx):
                logger.debug("Step '%s' skipped (condition false)", step.name)
                continue

            merged_args = {**step.args, **ctx}
            try:
                result = await tool_router.invoke(step.tool, **merged_args)
                results[step.name] = result
                ctx[step.name] = result
                logger.debug("Step '%s' completed: %s", step.name, result)
            except Exception as exc:
                logger.error("Step '%s' failed: %s", step.name, exc)
                results[step.name] = {"error": str(exc)}
                break

        return results


workflow_engine = WorkflowEngine()
