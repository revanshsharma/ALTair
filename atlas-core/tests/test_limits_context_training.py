import json
import subprocess
import sys
from pathlib import Path

import pytest

from app.core import context
from app.core.rate_limit import SlidingWindowLimiter
from app.memory import retrieval
from app.models.db import MemoryItem, TrainingCandidate
from app.services import training
from tests.conftest import AUTH, TOKEN

ROOT = Path(__file__).resolve().parents[1]


# ---- rate limiting ----


def test_limiter_blocks_over_limit_then_recovers():
    limiter = SlidingWindowLimiter(2, 60.0)
    assert limiter.hit("k", now=0.0) is True
    assert limiter.hit("k", now=1.0) is True
    assert limiter.hit("k", now=2.0) is False
    assert limiter.hit("k", now=61.5) is True


def test_limiter_keys_are_independent():
    limiter = SlidingWindowLimiter(1, 60.0)
    assert limiter.hit("a", now=0.0) is True
    assert limiter.hit("b", now=0.0) is True


def test_routes_return_429_over_limit(make_client):
    client = make_client(rate_limit_per_minute=2)
    assert client.get("/v1/settings", headers=AUTH).status_code == 200
    assert client.get("/v1/settings", headers=AUTH).status_code == 200
    r = client.get("/v1/settings", headers=AUTH)
    assert r.status_code == 429
    assert r.json()["error"]["code"] == "rate_limited"


def test_health_is_not_rate_limited(make_client):
    client = make_client(rate_limit_per_minute=1)
    for _ in range(5):
        assert client.get("/v1/health").status_code == 200


# ---- context building ----


def test_history_starts_with_a_user_message():
    history = [
        {"role": "assistant", "content": "orphan reply"},
        {"role": "user", "content": "q1"},
        {"role": "assistant", "content": "a1"},
    ]
    msgs = context.build_messages(history, "q2", turns=10, char_budget=10_000)
    assert msgs[0]["role"] == "user"
    assert msgs[-1] == {"role": "user", "content": "q2"}


def test_history_respects_character_budget_keeping_newest():
    history = []
    for i in range(3):
        history.append({"role": "user", "content": f"u{i}" + "x" * 100})
        history.append({"role": "assistant", "content": f"a{i}" + "y" * 100})
    msgs = context.build_messages(history, "now", turns=10, char_budget=260)
    contents = [m["content"] for m in msgs]
    assert contents[-1] == "now"
    assert not any(c.startswith("u0") for c in contents)


def test_system_prompt_includes_agent_and_memory():
    text = context.build_system("BASE", ["likes tea"], "Be brief.")
    assert text.startswith("BASE")
    assert "Be brief." in text
    assert "- likes tea" in text


def test_retrieval_skips_sensitive_and_keeps_preferences():
    pref = MemoryItem(kind="preference", content="prefers short answers", tags=[], sensitive=False)
    secret = MemoryItem(kind="fact", content="pin is 9999 for the vault", tags=[], sensitive=True)
    matched = MemoryItem(kind="fact", content="vault is in the garage", tags=[], sensitive=False)
    picked = retrieval.relevant_memories("where is the vault", [pref, secret, matched], limit=5)
    contents = [p.content for p in picked]
    assert "pin is 9999 for the vault" not in contents
    assert "prefers short answers" in contents
    assert "vault is in the garage" in contents


# ---- training candidates ----


def test_no_training_candidates_by_default(client):
    client.post("/v1/chat", json={"message": "hi"}, headers=AUTH)
    with client.app.state.session_factory() as db:
        assert db.query(TrainingCandidate).count() == 0


def test_candidates_are_reviewed_and_only_approved_are_exported(make_client, tmp_path):
    client = make_client(collect_training_candidates=True)
    client.post("/v1/chat", json={"message": "approve me"}, headers=AUTH)
    client.post("/v1/chat", json={"message": "reject me"}, headers=AUTH)
    with client.app.state.session_factory() as db:
        rows = db.query(TrainingCandidate).order_by(TrainingCandidate.id).all()
        assert [r.status for r in rows] == ["pending", "pending"]
        approve_id, reject_id = rows[0].id, rows[1].id
        training.review(db, approve_id, "approved")
        training.review(db, reject_id, "rejected")
        path, count = training.export_approved(db, str(tmp_path / "out"))

    assert count == 1
    lines = Path(path).read_text(encoding="utf-8").splitlines()
    assert len(lines) == 1
    record = json.loads(lines[0])
    assert record["messages"][0] == {"role": "user", "content": "approve me"}
    assert record["messages"][1]["role"] == "assistant"
    assert record["meta"]["candidate_id"] == approve_id
    assert record["meta"]["system_prompt_version"]
    assert "reject me" not in Path(path).read_text(encoding="utf-8")


def test_review_rejects_unknown_decision(make_client):
    client = make_client(collect_training_candidates=True)
    with client.app.state.session_factory() as db:
        with pytest.raises(ValueError):
            training.review(db, 1, "maybe")


def test_export_script_runs_in_isolated_mode(make_client, tmp_path):
    client = make_client(collect_training_candidates=True)
    client.post("/v1/chat", json={"message": "script export"}, headers=AUTH)
    with client.app.state.session_factory() as db:
        row = db.query(TrainingCandidate).one()
        training.review(db, row.id, "approved")

    db_url = f"sqlite:///{tmp_path}/test.db"
    out_dir = tmp_path / "exports"
    proc = subprocess.run(
        [sys.executable, "-I", str(ROOT / "scripts" / "export_training.py"), "--database-url", db_url, "--out-dir", str(out_dir)],
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert proc.returncode == 0, proc.stderr
    assert "Exported 1 approved" in proc.stdout
    assert TOKEN not in proc.stdout + proc.stderr
