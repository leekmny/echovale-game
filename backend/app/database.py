import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DDL = """
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS save_slots (
    slot_id INTEGER PRIMARY KEY CHECK (slot_id BETWEEN 1 AND 3),
    seed INTEGER NOT NULL,
    case_type TEXT NOT NULL CHECK (case_type IN ('RELIC_THEFT', 'POISONED_WELL', 'FORGED_DEED', 'SABOTAGED_BOAT')),
    in_game_day INTEGER NOT NULL DEFAULT 1,
    in_game_minute INTEGER NOT NULL CHECK (in_game_minute BETWEEN 0 AND 1439),
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS case_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seed INTEGER NOT NULL,
    case_type TEXT NOT NULL,
    culprit_id TEXT NOT NULL,
    accused_id TEXT NOT NULL,
    solved INTEGER NOT NULL CHECK (solved IN (0, 1)),
    contradictions_found INTEGER NOT NULL DEFAULT 0,
    clues_collected INTEGER NOT NULL DEFAULT 0,
    elapsed_real_sec INTEGER NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""


@contextmanager
def connection():
    path = Path(os.getenv("ECHOVALE_DB_PATH") or ROOT / "data" / "echovale.db")
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys = ON")
        with db:
            yield db
    finally:
        db.close()


def init_db():
    with connection() as db:
        db.executescript(DDL)
