"""Organizations: CRUD, duplicates, delete-check and delete (R10, R18)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, func, insert, select, update

from .. import config
from ..db import activities, contacts, deals, live_activities, live_contacts, live_deals, live_organizations, organizations
from ..schemas import OrganizationIn
from ..stages import OPEN_STAGES
from .common import as_dict, get_live, soft_delete
from .contacts import contact_rows
from .deals import deal_rows


def list_organizations(conn: Connection) -> list[dict[str, Any]]:
    contact_counts = (
        live_contacts(contacts.c.organization_id, func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_counts = (
        live_deals(deals.c.organization_id, func.count().label("n"))
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    stmt = (
        live_organizations(
            *organizations.c,
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(open_counts.c.n, 0).label("open_deal_count"),
        )
        .select_from(
            organizations.outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
            .outerjoin(open_counts, open_counts.c.organization_id == organizations.c.id)
        )
        .order_by(organizations.c.name)
    )
    return [_public(as_dict(r)) for r in conn.execute(stmt)]


def _public(row: dict[str, Any]) -> dict[str, Any]:
    row.pop("deleted_at", None)
    return row


def get_organization(conn: Connection, org_id: int) -> dict[str, Any]:
    org = _public(get_live(conn, organizations, org_id))
    org["contacts"] = contact_rows(conn, contacts.c.organization_id == org_id)
    org["deals"] = deal_rows(conn, deals.c.organization_id == org_id)
    return org


def create_organization(conn: Connection, data: OrganizationIn) -> dict[str, Any]:
    now = config.now()
    new_id = conn.execute(
        insert(organizations).values(**data.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return _public(get_live(conn, organizations, new_id))


def update_organization(conn: Connection, org_id: int, data: OrganizationIn) -> dict[str, Any]:
    get_live(conn, organizations, org_id)
    conn.execute(
        update(organizations).where(organizations.c.id == org_id).values(**data.model_dump(), updated_at=config.now())
    )
    return _public(get_live(conn, organizations, org_id))


def find_duplicates(conn: Connection, name: str, exclude_id: int | None = None) -> list[dict[str, Any]]:
    """Live organizations with the same name, ignoring case and outer spaces (R10, concern 6)."""
    name = name.strip()
    if not name:
        return []
    stmt = live_organizations(organizations.c.id, organizations.c.name)
    if exclude_id is not None:
        stmt = stmt.where(organizations.c.id != exclude_id)
    # Compared here, not in SQL: SQLite's lower() only changes ASCII letters, so "Ü" would never match.
    wanted = name.casefold()
    return [as_dict(r) for r in conn.execute(stmt.order_by(organizations.c.id)) if r.name.strip().casefold() == wanted]


def _deals_to_delete(org_id: int):
    # Deals left with neither link once the organization goes (R18).
    return live_deals(deals.c.id, deals.c.name).where(
        deals.c.organization_id == org_id, deals.c.main_contact_id.is_(None)
    )


def _kept_activities(org_id: int):
    # Kept when a contact of this organization was deleted (R19). Only this
    # organization's timeline shows them, so they go with it (R18).
    deleted_contacts = select(contacts.c.id).where(
        contacts.c.organization_id == org_id, contacts.c.deleted_at.is_not(None)
    )
    return activities.c.contact_id.in_(deleted_contacts)


def delete_check(conn: Connection, org_id: int) -> dict[str, Any]:
    org = get_live(conn, organizations, org_id)
    contact_count = conn.execute(
        live_contacts(func.count()).where(contacts.c.organization_id == org_id)
    ).scalar_one()
    deal_count = conn.execute(
        live_deals(func.count()).where(deals.c.organization_id == org_id, deals.c.main_contact_id.is_not(None))
    ).scalar_one()
    doomed = [as_dict(r) for r in conn.execute(_deals_to_delete(org_id).order_by(deals.c.name))]
    return {
        "name": org["name"],
        "contacts_to_unlink": contact_count,
        "deals_to_unlink": deal_count,
        "deals_to_delete": doomed,
        "activities_to_delete": conn.execute(
            live_activities(func.count()).where(_kept_activities(org_id))
        ).scalar_one(),
    }


def delete_organization(conn: Connection, org_id: int) -> None:
    get_live(conn, organizations, org_id)
    doomed = [r.id for r in conn.execute(_deals_to_delete(org_id))]
    if doomed:
        soft_delete(conn, activities, activities.c.deal_id.in_(doomed))
        soft_delete(conn, deals, deals.c.id.in_(doomed))
    soft_delete(conn, activities, _kept_activities(org_id))
    now = config.now()
    conn.execute(
        update(deals)
        .where(deals.c.deleted_at.is_(None), deals.c.organization_id == org_id)
        .values(organization_id=None, updated_at=now)
    )
    conn.execute(
        update(contacts)
        .where(contacts.c.deleted_at.is_(None), contacts.c.organization_id == org_id)
        .values(organization_id=None, updated_at=now)
    )
    soft_delete(conn, organizations, organizations.c.id == org_id)

