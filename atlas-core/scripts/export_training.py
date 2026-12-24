"""Export approved training candidates to a JSONL file.

A person runs this on purpose. Nothing exports automatically, and exporting
does not train any model. Only rows an reviewer marked "approved" are written.

Usage:
    python -I scripts/export_training.py --database-url sqlite:///./atlas.db --out-dir data/exports
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.config import get_settings  # noqa: E402
from app.database.session import make_engine, make_session_factory  # noqa: E402
from app.services.training import export_approved  # noqa: E402


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Export approved Atlas training examples to JSONL.")
    parser.add_argument("--database-url", default=None, help="Defaults to DATABASE_URL from the environment or .env")
    parser.add_argument("--out-dir", default=None, help="Defaults to TRAINING_EXPORT_DIR")
    args = parser.parse_args(argv)

    settings = get_settings()
    database_url = args.database_url or settings.database_url
    out_dir = args.out_dir or settings.training_export_dir

    engine = make_engine(database_url)
    try:
        with make_session_factory(engine)() as db:
            path, count = export_approved(db, out_dir)
    finally:
        engine.dispose()
    print(f"Exported {count} approved example(s) to {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
