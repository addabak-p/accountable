"""Dashboard figures with a fixed today, 2026-12-14 (R39–R46)."""

from datetime import datetime, timedelta

from sqlalchemy import insert, update

from backend.app.db import deal_stage_history

from .conftest import TODAY


def day(offset: int) -> str:
    return (TODAY + timedelta(days=offset)).isoformat()


def dash(api):
    return api.get("/api/dashboard")


def test_kpis(api):
    org = api.org()
    api.deal("Won Dec 1", organization_id=org["id"], stage="won", value_cents=1_000_00, close_date="2026-12-01")
    api.deal("Won Dec 14", organization_id=org["id"], stage="won", value_cents=2_000_00, close_date="2026-12-14")
    api.deal("Won Nov 30", organization_id=org["id"], stage="won", value_cents=4_000_00, close_date="2026-11-30")
    api.deal("Won Oct", organization_id=org["id"], stage="won", value_cents=8_000_00, close_date="2026-10-15")
    api.deal("Lost Dec", organization_id=org["id"], stage="lost", value_cents=9_000_00, close_date="2026-12-02")
    api.deal("Open A", organization_id=org["id"], stage="proposal", value_cents=10_000_00, close_date=day(-1))
    api.deal("Open B", organization_id=org["id"], stage="negotiation", value_cents=5_000_00, probability=50)
    k = dash(api)["kpis"]
    assert k == {
        "revenue_won_this_month_cents": 3_000_00,
        "revenue_won_last_month_cents": 4_000_00,
        "deals_won_this_month": 2,
        "deals_won_last_month": 1,
        "open_pipeline_cents": 15_000_00,
        "open_deal_count": 2,
        "expected_revenue_cents": 10_000_00 * 20 // 100 + 5_000_00 * 50 // 100,
        "late_count": 1,
    }


def test_monthly_series_covers_the_last_12_months(api):
    org = api.org()
    for close, value in [
        ("2025-12-31", 1),
        ("2026-01-01", 2),
        ("2026-01-31", 3),
        ("2026-07-04", 4),
        ("2026-12-14", 5),
        ("2026-12-20", 6),
    ]:
        api.deal(f"Won {close}", organization_id=org["id"], stage="won", value_cents=value * 100, close_date=close)
    months = dash(api)["monthly"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}" for m in range(1, 13)]
    by_month = {m["month"]: (m["revenue_cents"], m["deals_won"]) for m in months}
    assert by_month["2026-01"] == (500, 2)
    assert by_month["2026-07"] == (400, 1)
    assert by_month["2026-12"] == (500, 1)  # a won deal dated after today isn't counted yet
    assert sum(v for v, _ in by_month.values()) == 1400


def test_monthly_series_across_a_year_boundary(api, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2027-02-10")
    months = dash(api)["monthly"]
    assert months[0]["month"] == "2026-03" and months[-1]["month"] == "2027-02"


def test_funnel_counts_every_stage_each_deal_reached(api, engine):
    org = api.org()
    a = api.deal("A", organization_id=org["id"], value_cents=100)
    for stage in ("qualified", "proposal", "negotiation", "won"):
        api.move(a["id"], stage=stage)
    api.deal("B", organization_id=org["id"], value_cents=200, stage="proposal")  # added at Proposal
    c = api.deal("C", organization_id=org["id"], value_cents=400)
    api.move(c["id"], stage="qualified")
    api.move(c["id"], stage="lost")  # lost from Qualified
    old = api.deal("Old", organization_id=org["id"], value_cents=800, stage="won")
    with engine.begin() as conn:  # its only change was over a year ago
        conn.execute(
            update(deal_stage_history)
            .where(deal_stage_history.c.deal_id == old["id"])
            .values(changed_at=datetime(2025, 11, 1, 10, 0))
        )
    funnel = {f["stage"]: (f["count"], f["value_cents"]) for f in dash(api)["funnel"]}
    assert funnel == {
        "new": (3, 700),
        "qualified": (3, 700),
        "proposal": (2, 300),
        "negotiation": (1, 100),
        "won": (1, 100),
    }
    assert [f["stage"] for f in dash(api)["funnel"]] == ["new", "qualified", "proposal", "negotiation", "won"]


def date_history(engine, deal, when):
    with engine.begin() as conn:
        conn.execute(
            update(deal_stage_history).where(deal_stage_history.c.deal_id == deal["id"]).values(changed_at=when)
        )


def funnel_counts(api):
    return [f["count"] for f in dash(api)["funnel"]]  # new, qualified, proposal, negotiation, won


def test_funnel_leaves_out_stages_reached_over_a_year_ago(api, engine):
    deal = api.deal("Slow", stage="qualified", value_cents=100)
    date_history(engine, deal, datetime(2025, 6, 1))
    assert funnel_counts(api) == [0, 0, 0, 0, 0]
    api.move(deal["id"], stage="negotiation")  # passes Proposal
    assert funnel_counts(api) == [0, 0, 1, 1, 0]
    api.move(deal["id"], stage="won")
    assert funnel_counts(api) == [0, 0, 1, 1, 1]


def test_funnel_ignores_an_old_deal_that_was_only_lost_recently(api, engine):
    deal = api.deal("Lost late", stage="proposal", value_cents=100)
    date_history(engine, deal, datetime(2025, 6, 1))
    api.move(deal["id"], stage="lost")
    assert funnel_counts(api) == [0, 0, 0, 0, 0]
    api.move(deal["id"], stage="qualified", confirm_reopen=True)  # reopened: reaches Qualified only
    assert funnel_counts(api) == [0, 1, 0, 0, 0]


def test_funnel_counts_a_deal_once_per_stage(api):
    deal = api.deal("Back and forth", stage="proposal", value_cents=100)
    api.move(deal["id"], stage="new")
    api.move(deal["id"], stage="proposal")
    assert [(f["count"], f["value_cents"]) for f in dash(api)["funnel"]] == [(1, 100)] * 3 + [(0, 0)] * 2


def test_tiles_and_charts_agree_on_a_won_deal_dated_later_this_month(api):
    api.deal("Today", stage="won", value_cents=100, close_date=day(0))
    api.deal("Next week", stage="won", value_cents=900, close_date=day(6))
    d = dash(api)
    assert (d["kpis"]["deals_won_this_month"], d["kpis"]["revenue_won_this_month_cents"]) == (1, 100)
    assert (d["monthly"][-1]["deals_won"], d["monthly"][-1]["revenue_cents"]) == (1, 100)


def test_pipeline_by_stage(api):
    org = api.org()
    api.deal("N", organization_id=org["id"], stage="new", value_cents=1000)
    api.deal("P1", organization_id=org["id"], stage="proposal", value_cents=2000)
    api.deal("P2", organization_id=org["id"], stage="proposal", value_cents=3000, probability=50)
    api.deal("W", organization_id=org["id"], stage="won", value_cents=9000)
    pipeline = dash(api)["pipeline"]
    assert [p["stage"] for p in pipeline] == ["new", "qualified", "proposal", "negotiation"]
    assert pipeline[0] == {"stage": "new", "count": 1, "value_cents": 1000, "expected_cents": 50}
    assert pipeline[1] == {"stage": "qualified", "count": 0, "value_cents": 0, "expected_cents": 0}
    assert pipeline[2] == {"stage": "proposal", "count": 2, "value_cents": 5000, "expected_cents": 400 + 1500}


def test_follow_up_boundaries(api):
    contact = api.contact("Jane")
    for offset in (-30, -1, 0, 7, 8):
        api.activity(f"due {offset}", contact_id=contact["id"], follow_up_date=day(offset))
    api.activity("done", contact_id=contact["id"], follow_up_date=day(-2), done=True)
    api.activity("no follow-up", contact_id=contact["id"])
    follow = dash(api)["follow_ups"]
    assert [f["description"] for f in follow["overdue"]] == ["due -30", "due -1"]
    assert [f["description"] for f in follow["upcoming"]] == ["due 0", "due 7"]


def test_marking_done_removes_a_follow_up(api):
    contact = api.contact("Jane")
    act = api.activity("Call back", contact_id=contact["id"], follow_up_date=day(1))
    assert len(dash(api)["follow_ups"]["upcoming"]) == 1
    api.c.post(f"/api/activities/{act['id']}/done")
    assert dash(api)["follow_ups"]["upcoming"] == []


def test_follow_up_links(api):
    org = api.org("Northwind")
    jane = api.contact("Jane", organization_id=org["id"])
    deal = api.deal("Renewal", organization_id=org["id"])
    api.activity("On contact", contact_id=jane["id"], follow_up_date=day(1))
    api.activity("On deal", deal_id=deal["id"], follow_up_date=day(2))
    api.delete(f"/api/contacts/{jane['id']}")
    upcoming = dash(api)["follow_ups"]["upcoming"]
    on_contact, on_deal = upcoming
    # A deleted contact's kept follow-up links to the organization (concern 3).
    assert on_contact["contact"]["deleted"] is True
    assert on_contact["organization"] == {"id": org["id"], "name": "Northwind"}
    assert on_deal["deal"] == {"id": deal["id"], "name": "Renewal"}


def test_recent_activity_is_the_latest_ten_of_both_kinds(api, engine):
    contact = api.contact("Jane")
    for i in range(12):
        api.activity(f"act {i}", contact_id=contact["id"], happened_at=f"2026-12-{i + 1:02d}T10:00:00")
    deal = api.deal("Renewal")  # its creation is a stage change, today
    with engine.begin() as conn:
        conn.execute(
            insert(deal_stage_history).values(
                deal_id=deal["id"], from_stage="new", to_stage="qualified", changed_at=datetime(2026, 12, 11, 12)
            )
        )
    recent = dash(api)["recent"]
    assert len(recent) == 10
    labels = [r["description"] if r["kind"] == "activity" else r["to_stage"] for r in recent]
    assert labels == ["new", "act 11", "qualified", "act 10", "act 9", "act 8", "act 7", "act 6", "act 5", "act 4"]


def test_marking_a_deal_won_shows_next_time(api):
    deal = api.deal("Renewal", stage="negotiation", value_cents=5000)
    assert dash(api)["kpis"]["deals_won_this_month"] == 0
    api.move(deal["id"], stage="won")
    k = dash(api)["kpis"]
    assert k["deals_won_this_month"] == 1 and k["revenue_won_this_month_cents"] == 5000


def test_dashboard_reports_today(api):
    assert dash(api)["today"] == TODAY.isoformat()
