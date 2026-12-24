"""Training data flow: candidates -> human review -> approved JSONL export.

Rules enforced here:
- New candidates are always "pending".
- Only "approved" rows are exported.
- Memory items are never exported.
- Each exported row records the system instruction version used.
- Export runs only when a person calls it (CLI or an authorised route).

Exporting data does not train a model. It prepares a dataset for a later,
separate fine-tuning step.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.db import TrainingCandidate

VALID_DECISIONS = {"approved", "rejected"}


def review(db: Session, candidate_id: int, decision: str) -> TrainingCandidate | None:
    if decision not in VALID_DECISIONS:
        raise ValueError("decision must be approved or rejected")
    row = db.get(TrainingCandidate, candidate_id)
    if row is None:
        return None
    row.status = decision
    row.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    return row


def export_approved(db: Session, out_dir: str) -> tuple[str, int]:
    """Write approved rows to a JSONL file. Returns (path, row count).

    Each line: {"messages": [...], "meta": {...}}. Format is chat-style
    instruction data, which is what most fine-tuning tools accept.
    """
    rows = list(db.scalars(select(TrainingCandidate).where(TrainingCandidate.status == "approved").order_by(TrainingCandidate.id)))
    os.makedirs(out_dir, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = os.path.join(out_dir, f"atlas_approved_{stamp}.jsonl")
    with open(path, "w", encoding="utf-8") as fh:
        for row in rows:
            record = {
                "messages": [
                    {"role": "user", "content": row.prompt},
                    {"role": "assistant", "content": row.response},
                ],
                "meta": {
                    "candidate_id": row.id,
                    "source_provider": row.provider,
                    "system_prompt_version": row.system_prompt_version,
                    "reviewed_at": row.reviewed_at.isoformat() if row.reviewed_at else None,
                },
            }
            fh.write(json.dumps(record, ensure_ascii=False) + "\n")
    return path, len(rows)
