"""Contacts: CRUD, status filter, duplicates, delete-check and delete (R10, R19, R25)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, and_, func, insert, update

from .. import config
from ..db import activities, contacts, deals, live_activities, live_contacts, live_deals, organizations
from ..schemas import ContactIn
from .common import as_dict, check_live_link, get_live, soft_delete
from .deals import deal_rows


def contact_rows(conn: Connection, *where) -> list[dict[str, Any]]:
    """Live contacts with their organization's name."""
    stmt = (
        live_contacts(
            contacts.c.id,
            contacts.c.name,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.job_title,
            contacts.c.status,
            contacts.c.organization_id,
            organizations.c.name.label("organization_name"),
            contacts.c.created_at,
            contacts.c.updated_at,
        )
        .select_from(
            contacts.outerjoin(
                organizations,
                and_(organizations.c.id == contacts.c.organization_id, organizations.c.deleted_at.is_(None)),
            )
        )
        .where(*where)
        .order_by(contacts.c.name)
    )
    return [as_dict(r) for r in conn.execute(stmt)]


def list_contacts(conn: Connection, status: str | None = None) -> list[dict[str, Any]]:
    where = [contacts.c.status == status] if status else []
    return contact_rows(conn, *where)


def get_contact(conn: Connection, contact_id: int) -> dict[str, Any]:
    get_live(conn, contacts, contact_id)
    contact = contact_rows(conn, contacts.c.id == contact_id)[0]
    contact["deals"] = deal_rows(conn, deals.c.main_contact_id == contact_id)
    return contact


def _values(conn: Connection, data: ContactIn) -> dict[str, Any]:
    check_live_link(conn, organizations, data.organization_id, "organization_id")
    return data.model_dump()


def create_contact(conn: Connection, data: ContactIn) -> dict[str, Any]:
    now = config.now()
    new_id = conn.execute(
        insert(contacts).values(**_values(conn, data), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return contact_rows(conn, contacts.c.id == new_id)[0]


def update_contact(conn: Connection, contact_id: int, data: ContactIn) -> dict[str, Any]:
    get_live(conn, contacts, contact_id)
    conn.execute(
        update(contacts).where(contacts.c.id == contact_id).values(**_values(conn, data), updated_at=config.now())
    )
    return contact_rows(conn, contacts.c.id == contact_id)[0]


def find_duplicates(conn: Connection, email: str, exclude_id: int | None = None) -> list[dict[str, Any]]:
    """Live contacts with the same email, ignoring case and outer spaces (R10, concern 6)."""
    email = email.strip()
    if not email:
        return []
    stmt = live_contacts(contacts.c.id, contacts.c.name, contacts.c.email).where(contacts.c.email.is_not(None))
    if exclude_id is not None:
        stmt = stmt.where(contacts.c.id != exclude_id)
    # Compared here, not in SQL: SQLite's lower() only changes ASCII letters, so "Ü" would never match.
    wanted = email.casefold()
    return [as_dict(r) for r in conn.execute(stmt.order_by(contacts.c.id)) if r.email.strip().casefold() == wanted]


def delete_check(conn: Connection, contact_id: int) -> dict[str, Any]:
    contact = get_live(conn, contacts, contact_id)
    activity_count = conn.execute(
        live_activities(func.count()).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    org_name = None
    if contact["organization_id"] is not None:
        org_name = get_live(conn, organizations, contact["organization_id"])["name"]
    their_deals = [
        as_dict(r)
        for r in conn.execute(
            live_deals(deals.c.id, deals.c.name, deals.c.organization_id)
            .where(deals.c.main_contact_id == contact_id)
            .order_by(deals.c.name)
        )
    ]
    return {
        "name": contact["name"],
        "organization_name": org_name,
        "activity_count": activity_count,
        # With an organization the activities stay on its timeline; without, they go (R19).
        "activities": "kept" if org_name else "deleted",
        "deals_to_unlink": len([d for d in their_deals if d["organization_id"] is not None]),
        "deals_to_delete": [{"id": d["id"], "name": d["name"]} for d in their_deals if d["organization_id"] is None],
    }


def delete_contact(conn: Connection, contact_id: int) -> None:
    contact = get_live(conn, contacts, contact_id)
    doomed = [
        r.id
        for r in conn.execute(
            live_deals(deals.c.id).where(deals.c.main_contact_id == contact_id, deals.c.organization_id.is_(None))
        )
    ]
    if doomed:
        soft_delete(conn, activities, activities.c.deal_id.in_(doomed))
        soft_delete(conn, deals, deals.c.id.in_(doomed))
    conn.execute(
        update(deals)
        .where(deals.c.deleted_at.is_(None), deals.c.main_contact_id == contact_id)
        .values(main_contact_id=None, updated_at=config.now())
    )
    if contact["organization_id"] is None:
        soft_delete(conn, activities, activities.c.contact_id == contact_id)
    # A deleted contact keeps its organization_id, so the organization's
    # timeline still finds its kept activities (spec 2.3).
    soft_delete(conn, contacts, contacts.c.id == contact_id)
