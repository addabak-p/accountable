"""Helpers shared by the services."""

from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager
from datetime import date
from typing import Any

from sqlalchemy import Connection, Table, insert, update

from .. import config, db
from ..errors import Invalid, NotFound
from ..schemas import MAX_ID
from ..stages import is_open


@contextmanager
def transaction() -> Generator[Connection]:
    """One transaction per request: any error rolls back every change (R22)."""
    with db.get_engine().begin() as conn:
        yield conn


def as_dict(row: Any) -> dict[str, Any]:
    return dict(row._mapping)


def get_live(conn: Connection, table: Table, record_id: int) -> dict[str, Any]:
    """The live row, or 404 for a missing or deleted record (spec 2.4)."""
    if abs(record_id) > MAX_ID:  # SQLite can't hold it, so no record has it.
        raise NotFound()
    row = conn.execute(db.live(table).where(table.c.id == record_id)).first()
    if row is None:
        raise NotFound()
    return as_dict(row)


def check_live_link(conn: Connection, table: Table, record_id: int | None, field: str) -> dict[str, Any] | None:
    """A linked record must exist and not be deleted; otherwise a field error."""
    if record_id is None:
        return None
    row = conn.execute(db.live(table).where(table.c.id == record_id)).first()
    if row is None:
        raise Invalid({field: "This record no longer exists"})
    return as_dict(row)


def insert_row(conn: Connection, table: Table, **values: Any) -> int:
    """Add one row and return its new id."""
    key = conn.execute(insert(table).values(**values)).inserted_primary_key
    assert key is not None  # SQLAlchemy always sets it after a single-row insert.
    return key[0]


def soft_delete(conn: Connection, table: Table, *where) -> None:
    now = config.now()
    conn.execute(update(table).where(table.c.deleted_at.is_(None), *where).values(deleted_at=now, updated_at=now))


def is_late(stage: str, close_date: date | None, today: date | None = None) -> bool:
    """R12: open, with a close date before today."""
    return is_open(stage) and close_date is not None and close_date < (today or config.today())
