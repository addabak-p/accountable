"""Deals: CRUD, the stage rules, reopen, history and board moves (R9, R11–R16, R20).

`_stage_change` is the only code that changes a deal's stage. The edit form
(PUT), the board (move), the keyboard and the Move to… menu all go through it,
so every change gets the same probability and close-date rules and its
history row (R14).
"""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy import Connection, and_, func, insert, select, update

from .. import config
from ..db import activities, contacts, deal_stage_history, deals, live_activities, live_deals, organizations
from ..errors import Invalid, NeedsReopenConfirmation
from ..schemas import DealIn, DealMove
from ..stages import CLOSED_STAGES, DEFAULT_PROBABILITY, OPEN_STAGES, is_open
from .common import as_dict, check_live_link, get_live, is_late, soft_delete

MIN_GAP = 1e-6
_KEEP = object()


def deal_rows(conn: Connection, *where) -> list[dict[str, Any]]:
    """Live deals with organization and main contact names, and the late flag."""
    stmt = (
        live_deals(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value_cents,
            deals.c.probability,
            deals.c.close_date,
            deals.c.position,
            deals.c.organization_id,
            organizations.c.name.label("organization_name"),
            deals.c.main_contact_id,
            contacts.c.name.label("main_contact_name"),
            deals.c.created_at,
            deals.c.updated_at,
        )
        .select_from(
            deals.outerjoin(
                organizations,
                and_(organizations.c.id == deals.c.organization_id, organizations.c.deleted_at.is_(None)),
            ).outerjoin(
                contacts,
                and_(contacts.c.id == deals.c.main_contact_id, contacts.c.deleted_at.is_(None)),
            )
        )
        .where(*where)
        .order_by(deals.c.stage, deals.c.position)
    )
    today = config.today()
    rows = []
    for r in conn.execute(stmt):
        row = as_dict(r)
        row["late"] = is_late(row["stage"], row["close_date"], today)
        rows.append(row)
    return rows


def list_deals(conn: Connection) -> list[dict[str, Any]]:
    return deal_rows(conn)


def get_deal(conn: Connection, deal_id: int) -> dict[str, Any]:
    get_live(conn, deals, deal_id)
    return deal_rows(conn, deals.c.id == deal_id)[0]


def _check_links(conn: Connection, organization_id: int | None, main_contact_id: int | None) -> None:
    check_live_link(conn, organizations, organization_id, "organization_id")
    check_live_link(conn, contacts, main_contact_id, "main_contact_id")


def _write_history(conn: Connection, deal_id: int, from_stage: str | None, to_stage: str) -> None:
    conn.execute(
        insert(deal_stage_history).values(
            deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=config.now()
        )
    )


def _stage_change(
    conn: Connection,
    deal: dict[str, Any],
    new_stage: str,
    *,
    confirm_reopen: bool,
    new_close_date: date | None,
    probability: int | None = None,
    close_date: Any = _KEEP,
) -> dict[str, Any]:
    """The values for a stage change, after writing its history row.

    - R11: the probability resets to the new stage's, unless one is given.
    - R13, R16: into Won or Lost (also Won <-> Lost), the close date becomes
      today, unless a different date was given in the same edit. Clearing the
      date also gives today: a won deal with no date would be in no month's revenue.
    - R15: from Won or Lost to an open stage is a reopen. It needs
      confirm_reopen, clears the close date and sets the new one if given.
    """
    old_stage = deal["stage"]
    if old_stage == new_stage:
        return {}
    reopen = old_stage in CLOSED_STAGES and is_open(new_stage)
    if reopen and not confirm_reopen:
        raise NeedsReopenConfirmation()
    values: dict[str, Any] = {
        "stage": new_stage,
        "probability": DEFAULT_PROBABILITY[new_stage] if probability is None else probability,
    }
    if new_stage in CLOSED_STAGES:
        values["close_date"] = config.today() if close_date is _KEEP or close_date is None else close_date
    elif reopen:
        values["close_date"] = new_close_date
    elif close_date is not _KEEP:
        values["close_date"] = close_date
    _write_history(conn, deal["id"], old_stage, new_stage)
    return values


def _column(conn: Connection, stage: str, exclude_id: int | None = None) -> list[tuple[int, float]]:
    stmt = live_deals(deals.c.id, deals.c.position).where(deals.c.stage == stage)
    if exclude_id is not None:
        stmt = stmt.where(deals.c.id != exclude_id)
    return [(r.id, r.position) for r in conn.execute(stmt.order_by(deals.c.position, deals.c.id))]


def _top_position(conn: Connection, stage: str) -> float:
    lowest = conn.execute(live_deals(func.min(deals.c.position)).where(deals.c.stage == stage)).scalar_one()
    return 1.0 if lowest is None else lowest - 1.0


def _renumber(conn: Connection, column: list[tuple[int, float]]) -> list[tuple[int, float]]:
    renumbered = []
    for index, (deal_id, _) in enumerate(column, start=1):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=float(index)))
        renumbered.append((deal_id, float(index)))
    return renumbered


def _place(conn: Connection, stage: str, deal_id: int, before_id: int | None, after_id: int | None) -> float:
    """A position between the given neighbours (spec 2.3, card order).

    before_id is the card that will sit just above, after_id the one just
    below. With one of them, the other is its current neighbour; with
    neither, the card goes to the top. Neighbours too close together get the
    column renumbered 1, 2, 3, … first, in the same transaction.
    """
    column = _column(conn, stage, exclude_id=deal_id)
    ids = [i for i, _ in column]
    for field, neighbour in (("before_id", before_id), ("after_id", after_id)):
        if neighbour is not None and neighbour not in ids:
            raise Invalid({field: "That card is not in this column"})

    def neighbours() -> tuple[float | None, float | None]:
        positions = dict(column)
        if before_id is not None:
            index = ids.index(before_id)
            above = positions[before_id]
            below = column[index + 1][1] if index + 1 < len(column) else None
            if after_id is not None and after_id != (column[index + 1][0] if index + 1 < len(column) else None):
                raise Invalid({"after_id": "The two cards are not next to each other"})
            return above, below
        if after_id is not None:
            index = ids.index(after_id)
            return (column[index - 1][1] if index > 0 else None), positions[after_id]
        return None, (column[0][1] if column else None)

    above, below = neighbours()
    if above is not None and below is not None and below - above < MIN_GAP:
        column = _renumber(conn, column)
        above, below = neighbours()
    if above is not None and below is not None:
        return (above + below) / 2
    if above is not None:
        return above + 1.0
    if below is not None:
        return below - 1.0
    return 1.0


def create_deal(conn: Connection, data: DealIn) -> dict[str, Any]:
    _check_links(conn, data.organization_id, data.main_contact_id)
    now = config.now()
    close_date = data.close_date
    if data.stage in CLOSED_STAGES and close_date is None:
        close_date = config.today()
    new_id = conn.execute(
        insert(deals).values(
            name=data.name,
            organization_id=data.organization_id,
            main_contact_id=data.main_contact_id,
            stage=data.stage,
            value_cents=data.value_cents,
            probability=DEFAULT_PROBABILITY[data.stage] if data.probability is None else data.probability,
            close_date=close_date,
            position=_top_position(conn, data.stage),  # R37: a new card goes to the top
            created_at=now,
            updated_at=now,
        )
    ).inserted_primary_key[0]
    _write_history(conn, new_id, None, data.stage)  # concern 5
    return get_deal(conn, new_id)


def update_deal(conn: Connection, deal_id: int, data: DealIn) -> dict[str, Any]:
    deal = get_live(conn, deals, deal_id)
    _check_links(conn, data.organization_id, data.main_contact_id)
    values: dict[str, Any] = {
        "name": data.name,
        "organization_id": data.organization_id,
        "main_contact_id": data.main_contact_id,
        "value_cents": data.value_cents,
        "close_date": data.close_date,
        "updated_at": config.now(),
    }
    if data.stage != deal["stage"]:
        explicit_close = data.close_date if data.close_date != deal["close_date"] else _KEEP
        values.update(
            _stage_change(
                conn,
                deal,
                data.stage,
                confirm_reopen=data.confirm_reopen,
                new_close_date=data.new_close_date,
                probability=data.probability,
                close_date=explicit_close,
            )
        )
        values["position"] = _top_position(conn, data.stage)
    else:
        values["probability"] = deal["probability"] if data.probability is None else data.probability
        if data.stage in CLOSED_STAGES and data.close_date is None:
            values["close_date"] = config.today()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    return get_deal(conn, deal_id)


def move_deal(conn: Connection, deal_id: int, move: DealMove) -> dict[str, Any]:
    """A board move: new stage and place in one transaction (spec 2.4)."""
    deal = get_live(conn, deals, deal_id)
    values = _stage_change(
        conn, deal, move.stage, confirm_reopen=move.confirm_reopen, new_close_date=move.new_close_date
    )
    values["position"] = _place(conn, move.stage, deal_id, move.before_id, move.after_id)
    values["updated_at"] = config.now()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    return get_deal(conn, deal_id)


def history(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    get_live(conn, deals, deal_id)
    stmt = (
        select(deal_stage_history)
        .where(deal_stage_history.c.deal_id == deal_id)
        .order_by(deal_stage_history.c.changed_at, deal_stage_history.c.id)
    )
    return [as_dict(r) for r in conn.execute(stmt)]


def delete_check(conn: Connection, deal_id: int) -> dict[str, Any]:
    deal = get_live(conn, deals, deal_id)
    count = conn.execute(live_activities(func.count()).where(activities.c.deal_id == deal_id)).scalar_one()
    return {"name": deal["name"], "activity_count": count, "is_open": deal["stage"] in OPEN_STAGES}


def delete_deal(conn: Connection, deal_id: int) -> None:
    """R20: the deal and its activities. The stage history stays."""
    get_live(conn, deals, deal_id)
    soft_delete(conn, activities, activities.c.deal_id == deal_id)
    soft_delete(conn, deals, deals.c.id == deal_id)
