"""Activities: create, edit, delete and mark done (R21, R31)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, insert, update

from .. import config
from ..db import activities, contacts, deals
from ..schemas import ActivityIn
from .common import check_live_link, get_live, soft_delete


def _public(row: dict[str, Any]) -> dict[str, Any]:
    row.pop("deleted_at", None)
    return row


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    return _public(get_live(conn, activities, activity_id))


def create_activity(conn: Connection, data: ActivityIn) -> dict[str, Any]:
    check_live_link(conn, contacts, data.contact_id, "contact_id")
    check_live_link(conn, deals, data.deal_id, "deal_id")
    now = config.now()
    new_id = conn.execute(
        insert(activities).values(
            **data.model_dump(exclude={"happened_at"}),
            happened_at=data.happened_at or now,
            created_at=now,
            updated_at=now,
        )
    ).inserted_primary_key[0]
    return get_activity(conn, new_id)


def update_activity(conn: Connection, activity_id: int, data: ActivityIn) -> dict[str, Any]:
    current = get_live(conn, activities, activity_id)
    # A kept activity of a deleted contact can still be edited (concern 3),
    # but moving an activity onto a deleted record is refused.
    if data.contact_id != current["contact_id"]:
        check_live_link(conn, contacts, data.contact_id, "contact_id")
    if data.deal_id != current["deal_id"]:
        check_live_link(conn, deals, data.deal_id, "deal_id")
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(
            **data.model_dump(exclude={"happened_at"}),
            happened_at=data.happened_at or current["happened_at"],
            updated_at=config.now(),
        )
    )
    return get_activity(conn, activity_id)


def mark_done(conn: Connection, activity_id: int) -> dict[str, Any]:
    get_live(conn, activities, activity_id)
    conn.execute(
        update(activities).where(activities.c.id == activity_id).values(done=True, updated_at=config.now())
    )
    return get_activity(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    get_live(conn, activities, activity_id)
    soft_delete(conn, activities, activities.c.id == activity_id)

