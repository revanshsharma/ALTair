from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.errors import AtlasError
from app.core.permissions import require_capability
from app.deps import get_db
from app.models.db import AuditLog
from app.schemas.api import ToolExecute
from app.services import tools as tool_registry

router = APIRouter(tags=["tools"])


@router.get("/tools", dependencies=[Depends(require_capability("tools.execute"))])
def list_tools() -> dict:
    return {"tools": tool_registry.list_tools()}


@router.post("/tools/execute", dependencies=[Depends(require_capability("tools.execute"))])
def execute_tool(body: ToolExecute, db: Session = Depends(get_db)) -> dict:
    tool = tool_registry.get_tool(body.tool)
    if tool is None:
        raise AtlasError(404, "tool_not_found", "That tool is not registered.")
    result = tool.run(body.arguments)
    db.add(AuditLog(action="tool.execute", detail=f"tool={tool.name}"))
    db.commit()
    return {"tool": tool.name, "result": result}
