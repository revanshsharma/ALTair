from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AtlasError
from app.core.permissions import require_capability
from app.deps import get_db
from app.models.db import Agent
from app.schemas.api import AgentCreate, AgentOut

router = APIRouter(tags=["agents"])


def _out(a: Agent) -> AgentOut:
    return AgentOut(
        id=a.id,
        name=a.name,
        description=a.description,
        system_prompt=a.system_prompt,
        provider=a.provider,
        model=a.model,
        enabled=a.enabled,
        created_at=a.created_at,
    )


@router.get("/agents", response_model=list[AgentOut])
def list_agents(db: Session = Depends(get_db)) -> list[AgentOut]:
    rows = db.scalars(select(Agent).order_by(Agent.name))
    return [_out(a) for a in rows]


@router.post("/agents", response_model=AgentOut, status_code=201, dependencies=[Depends(require_capability("settings.write"))])
def create_agent(body: AgentCreate, db: Session = Depends(get_db)) -> AgentOut:
    agent = Agent(
        name=body.name,
        description=body.description,
        system_prompt=body.system_prompt,
        provider=body.provider,
        model=body.model,
        enabled=body.enabled,
    )
    db.add(agent)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AtlasError(409, "conflict", "An agent with that name already exists.") from None
    db.refresh(agent)
    return _out(agent)
