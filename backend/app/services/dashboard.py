"""Every dashboard figure in one response (R39–R46), from live data only."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection, and_, func, select

from .. import config
from ..db import activities, deal_stage_history, deals, live_deals
from ..stages import OPEN_STAGES
from .timelines import activity_entry, activity_query, newest_first, stage_entry, stage_query

FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")
RECENT_COUNT = 10
UPCOMING_DAYS = 7


def _month_start(d: date, back: int = 0) -> date:
    index = d.year * 12 + d.month - 1 - back
    return date(index // 12, index % 12 + 1, 1)


def _expected(value_cents: int, probability: int) -> int:
    return round(value_cents * probability / 100)


def _monthly(conn: Connection, today: date) -> list[dict[str, Any]]:
    """R40, R41: revenue and deals won per month, last 12 months, by close date."""
    first = _month_start(today, 11)
    won = conn.execute(
        live_deals(deals.c.value_cents, deals.c.close_date).where(
            deals.c.stage == "won", deals.c.close_date >= first, deals.c.close_date <= today
        )
    ).all()
    months = []
    for back in range(11, -1, -1):
        start = _month_start(today, back)
        end = _month_start(today, back - 1)
        in_month = [r for r in won if start <= r.close_date < end]
        months.append(
            {
                "month": start.strftime("%Y-%m"),
                "revenue_cents": sum(r.value_cents for r in in_month),
                "deals_won": len(in_month),
            }
        )
    return months


def _funnel(conn: Connection, today: date) -> list[dict[str, Any]]:
    """R42, concern 12: value of the deals that reached each stage, for deals
    with a stage change in the last 12 months. A deal that reached a later
    stage (or Won) also counts for the earlier ones, so a deal added straight
    at Proposal counts for New and Qualified."""
    since = datetime.combine(today - timedelta(days=365), time())
    active = (
        select(deal_stage_history.c.deal_id)
        .where(deal_stage_history.c.changed_at >= since)
        .distinct()
        .subquery()
    )
    rows = conn.execute(
        select(deals.c.id, deals.c.value_cents, deal_stage_history.c.to_stage)
        .select_from(deals.join(deal_stage_history, deal_stage_history.c.deal_id == deals.c.id))
        .where(deals.c.deleted_at.is_(None), deals.c.id.in_(select(active.c.deal_id)))
    ).all()
    furthest: dict[int, int] = {}
    values: dict[int, int] = {}
    for r in rows:
        if r.to_stage in FUNNEL_STAGES:
            furthest[r.id] = max(furthest.get(r.id, -1), FUNNEL_STAGES.index(r.to_stage))
        else:
            furthest.setdefault(r.id, -1)
        values[r.id] = r.value_cents
    result = []
    for index, stage in enumerate(FUNNEL_STAGES):
        reached = [deal_id for deal_id, top in furthest.items() if top >= index]
        result.append({"stage": stage, "count": len(reached), "value_cents": sum(values[d] for d in reached)})
    return result


def _pipeline(conn: Connection) -> list[dict[str, Any]]:
    """R43: open value by stage."""
    rows = conn.execute(
        live_deals(deals.c.stage, deals.c.value_cents, deals.c.probability).where(deals.c.stage.in_(OPEN_STAGES))
    ).all()
    return [
        {
            "stage": stage,
            "count": sum(1 for r in rows if r.stage == stage),
            "value_cents": sum(r.value_cents for r in rows if r.stage == stage),
            "expected_cents": sum(_expected(r.value_cents, r.probability) for r in rows if r.stage == stage),
        }
        for stage in OPEN_STAGES
    ]


def _follow_ups(conn: Connection, today: date) -> dict[str, list[dict[str, Any]]]:
    """R44: overdue (before today, not done) and upcoming (today to 7 days from now)."""
    pending = and_(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
    overdue = conn.execute(
        activity_query(pending, activities.c.follow_up_date < today).order_by(
            activities.c.follow_up_date, activities.c.id
        )
    )
    upcoming = conn.execute(
        activity_query(
            pending,
            activities.c.follow_up_date >= today,
            activities.c.follow_up_date <= today + timedelta(days=UPCOMING_DAYS),
        ).order_by(activities.c.follow_up_date, activities.c.id)
    )
    return {
        "overdue": [activity_entry(r) for r in overdue],
        "upcoming": [activity_entry(r) for r in upcoming],
    }


def _recent(conn: Connection) -> list[dict[str, Any]]:
    """R45: the latest 10 activities and stage changes."""
    acts = conn.execute(
        activity_query().order_by(activities.c.happened_at.desc(), activities.c.id.desc()).limit(RECENT_COUNT)
    )
    stages = conn.execute(
        stage_query()
        .order_by(deal_stage_history.c.changed_at.desc(), deal_stage_history.c.id.desc())
        .limit(RECENT_COUNT)
    )
    return newest_first([activity_entry(r) for r in acts] + [stage_entry(r) for r in stages])[:RECENT_COUNT]


def dashboard(conn: Connection) -> dict[str, Any]:
    today = config.today()
    this_month = _month_start(today)
    last_month = _month_start(today, 1)

    def won_between(start: date, end: date) -> tuple[int, int]:
        row = conn.execute(
            live_deals(func.count(), func.coalesce(func.sum(deals.c.value_cents), 0)).where(
                deals.c.stage == "won", deals.c.close_date >= start, deals.c.close_date < end
            )
        ).one()
        return row[0], row[1]

    won_now, revenue_now = won_between(this_month, _month_start(today, -1))
    won_before, revenue_before = won_between(last_month, this_month)
    open_rows = conn.execute(
        live_deals(deals.c.value_cents, deals.c.probability, deals.c.close_date).where(
            deals.c.stage.in_(OPEN_STAGES)
        )
    ).all()
    return {
        "today": today,
        "kpis": {
            "revenue_won_this_month_cents": revenue_now,
            "revenue_won_last_month_cents": revenue_before,
            "deals_won_this_month": won_now,
            "deals_won_last_month": won_before,
            "open_pipeline_cents": sum(r.value_cents for r in open_rows),
            "open_deal_count": len(open_rows),
            "expected_revenue_cents": sum(_expected(r.value_cents, r.probability) for r in open_rows),
            "late_count": sum(1 for r in open_rows if r.close_date is not None and r.close_date < today),
        },
        "monthly": _monthly(conn, today),
        "funnel": _funnel(conn, today),
        "pipeline": _pipeline(conn),
        "follow_ups": _follow_ups(conn, today),
        "recent": _recent(conn),
    }
