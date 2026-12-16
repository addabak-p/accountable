"""Settings read from the environment.

ACCOUNTABLE_DB: path of the SQLite file (default data/accountable.db).
ACCOUNTABLE_TODAY: an ISO date that replaces "today", for tests only.
"""

from __future__ import annotations

import os
from datetime import date, datetime
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"


def db_path() -> Path:
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value) if value else DEFAULT_DB


def today() -> date:
    """Today in the server's local time zone, or the fixed test date."""
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return date.today()


def now() -> datetime:
    """Local time without microseconds. With a fixed test date, keeps the clock time."""
    current = datetime.now().replace(microsecond=0)
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        d = date.fromisoformat(fixed)
        current = current.replace(year=d.year, month=d.month, day=d.day)
    return current
