"""Timelines for organizations, contacts and deals (R28–R30, concerns 2, 3 and 13).

Entries are newest first. Two kinds:

    {"kind": "activity", "id", "type", "description", "at", "follow_up_date", "done",
     "contact": {"id", "name", "deleted"} | None, "deal": {"id", "name"} | None,
     "organization": {"id", "name"} | None}
    {"kind": "stage", "id", "at", "from_stage", "to_stage", "deal": {"id", "name"}}

"organization" is set on activities of a deleted contact, which link there
instead (concern 3).
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, Select, and_, or_, select
from sqlalchemy.sql import ColumnElement

from ..db import activities, contacts, deal_stage_history, deals, live_activities, organizations
from .common import get_live

_org_of_contact = organizations.alias("contact_org")


def activity_query(*where: ColumnElement) -> Select:
    """Live activities with their contact (deleted ones too) and live deal."""
    return (
        live_activities(
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.happened_at,
            activities.c.follow_up_date,
            activities.c.done,
            activities.c.contact_id,
            contacts.c.name.label("contact_name"),
            contacts.c.deleted_at.label("contact_deleted_at"),
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
            _org_of_contact.c.id.label("contact_org_id"),
            _org_of_contact.c.name.label("contact_org_name"),
        )
        .select_from(
            activities.outerjoin(contacts, contacts.c.id == activities.c.contact_id)
            .outerjoin(deals, deals.c.id == activities.c.deal_id)
            .outerjoin(
                _org_of_contact,
                and_(_org_of_contact.c.id == contacts.c.organization_id, _org_of_contact.c.deleted_at.is_(None)),
            )
        )
        # An activity on a deleted deal was deleted with it; this is a safety net.
        .where(or_(activities.c.deal_id.is_(None), deals.c.deleted_at.is_(None)), *where)
    )


def activity_entry(row: Any) -> dict[str, Any]:
    r = row._mapping
    contact = None
    organization = None
    if r["contact_id"] is not None:
        deleted = r["contact_deleted_at"] is not None
        contact = {"id": r["contact_id"], "name": r["contact_name"], "deleted": deleted}
        if deleted and r["contact_org_id"] is not None:
            organization = {"id": r["contact_org_id"], "name": r["contact_org_name"]}
    return {
        "kind": "activity",
        "id": r["id"],
        "type": r["type"],
        "description": r["description"],
        "at": r["happened_at"],
        "follow_up_date": r["follow_up_date"],
        "done": r["done"],
        "contact": contact,
        "deal": {"id": r["deal_id"], "name": r["deal_name"]} if r["deal_id"] is not None else None,
        "organization": organization,
    }


def stage_query(*where: ColumnElement) -> Select:
    """Stage changes of live deals."""
    return (
        select(
            deal_stage_history.c.id,
            deal_stage_history.c.changed_at,
            deal_stage_history.c.from_stage,
            deal_stage_history.c.to_stage,
            deals.c.id.label("deal_id"),
            deals.c.name.label("deal_name"),
        )
        .select_from(deal_stage_history.join(deals, deals.c.id == deal_stage_history.c.deal_id))
        .where(deals.c.deleted_at.is_(None), *where)
    )


def stage_entry(row: Any) -> dict[str, Any]:
    r = row._mapping
    return {
        "kind": "stage",
        "id": r["id"],
        "at": r["changed_at"],
        "from_stage": r["from_stage"],
        "to_stage": r["to_stage"],
        "deal": {"id": r["deal_id"], "name": r["deal_name"]},
    }


def newest_first(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # Stage changes sort after activities at the same moment; ids break ties.
    return sorted(entries, key=lambda e: (e["at"], e["kind"] == "activity", e["id"]), reverse=True)


def organization_timeline(conn: Connection, org_id: int) -> list[dict[str, Any]]:
    """Concern 2: its contacts' activities (deleted contacts too), its deals'
    activities and its deals' stage changes."""
    get_live(conn, organizations, org_id)
    acts = conn.execute(
        activity_query(
            or_(
                contacts.c.organization_id == org_id,
                and_(deals.c.organization_id == org_id, deals.c.deleted_at.is_(None)),
            )
        )
    )
    stages = conn.execute(stage_query(deals.c.organization_id == org_id))
    return newest_first([activity_entry(r) for r in acts] + [stage_entry(r) for r in stages])


def contact_timeline(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    """R29, concern 13: activities on the contact, and on the deals where they
    are the main contact right now."""
    get_live(conn, contacts, contact_id)
    acts = conn.execute(
        activity_query(
            or_(
                activities.c.contact_id == contact_id,
                and_(deals.c.main_contact_id == contact_id, deals.c.deleted_at.is_(None)),
            )
        )
    )
    return newest_first([activity_entry(r) for r in acts])


def deal_timeline(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    """R30: activities and stage changes."""
    get_live(conn, deals, deal_id)
    acts = conn.execute(activity_query(activities.c.deal_id == deal_id))
    stages = conn.execute(stage_query(deal_stage_history.c.deal_id == deal_id))
    return newest_first([activity_entry(r) for r in acts] + [stage_entry(r) for r in stages])
