"""Every dashboard figure in one response (R39–R46), from live data only."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection, and_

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


def _stages_reached(from_stage: str | None, to_stage: str) -> tuple[str, ...]:
    """The funnel stages a stage change reaches. A jump forward passes the
    stages in between, so a deal added straight at Proposal also reaches New
    and Qualified. Lost isn't in the funnel."""
    if to_stage not in FUNNEL_STAGES:
        return ()
    end = FUNNEL_STAGES.index(to_stage)
    if from_stage is None:
        start = 0
    elif from_stage in FUNNEL_STAGES:
        start = min(FUNNEL_STAGES.index(from_stage) + 1, end)
    else:  # reopened from Lost, or Lost to Won
        start = end
    return FUNNEL_STAGES[start : end + 1]


def _funnel(conn: Connection, today: date) -> list[dict[str, Any]]:
    """R42, concern 12: value of the deals that reached each stage in the last
    12 months. Stages a deal reached before that don't count."""
    since = datetime.combine(today - timedelta(days=365), time())
    h = deal_stage_history.c
    rows = conn.execute(
        live_deals(deals.c.id, deals.c.value_cents, h.from_stage, h.to_stage)
        .select_from(deals.join(deal_stage_history, h.deal_id == deals.c.id))
        .where(h.changed_at >= since)
    ).all()
    reached: dict[str, dict[int, int]] = {stage: {} for stage in FUNNEL_STAGES}
    for r in rows:
        for stage in _stages_reached(r.from_stage, r.to_stage):
            reached[stage][r.id] = r.value_cents
    return [
        {"stage": stage, "count": len(values), "value_cents": sum(values.values())}
        for stage, values in reached.items()
    ]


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
    monthly = _monthly(conn, today)
    # The tiles read the chart's months, so the two can't disagree (R39–R41).
    last_month, this_month = monthly[-2:]
    open_rows = conn.execute(
        live_deals(deals.c.value_cents, deals.c.probability, deals.c.close_date).where(
            deals.c.stage.in_(OPEN_STAGES)
        )
    ).all()
    return {
        "today": today,
        "kpis": {
            "revenue_won_this_month_cents": this_month["revenue_cents"],
            "revenue_won_last_month_cents": last_month["revenue_cents"],
            "deals_won_this_month": this_month["deals_won"],
            "deals_won_last_month": last_month["deals_won"],
            "open_pipeline_cents": sum(r.value_cents for r in open_rows),
            "open_deal_count": len(open_rows),
            "expected_revenue_cents": sum(_expected(r.value_cents, r.probability) for r in open_rows),
            "late_count": sum(1 for r in open_rows if r.close_date is not None and r.close_date < today),
        },
        "monthly": monthly,
        "funnel": _funnel(conn, today),
        "pipeline": _pipeline(conn),
        "follow_ups": _follow_ups(conn, today),
        "recent": _recent(conn),
    }
