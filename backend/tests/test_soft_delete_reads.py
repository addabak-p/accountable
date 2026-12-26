"""Concern 7: deleted records appear in no list, search, timeline or figure."""

import json
from datetime import timedelta

import pytest

from .conftest import TODAY

OVERDUE = (TODAY - timedelta(days=2)).isoformat()
SOON = (TODAY + timedelta(days=2)).isoformat()


@pytest.fixture
def world(api):
    """Live records, and deleted ones whose names all contain GHOST."""
    org = api.org("Live Org")
    contact = api.contact("Live Person", organization_id=org["id"], email="live@example.com")
    won = api.deal(
        "Live win", organization_id=org["id"], main_contact_id=contact["id"], stage="won", value_cents=100_000
    )
    open_deal = api.deal("Live open", organization_id=org["id"], stage="proposal", value_cents=50_000)
    api.activity("Live follow-up", contact_id=contact["id"], follow_up_date=OVERDUE)
    api.activity("Live soon", deal_id=open_deal["id"], follow_up_date=SOON)

    ghost_org = api.org("GHOST org")
    ghost_person = api.contact("GHOST person", email="ghost@example.com")  # no org: activities go too
    api.activity("GHOST call", contact_id=ghost_person["id"], follow_up_date=OVERDUE)
    ghost_won = api.deal("GHOST win", organization_id=org["id"], stage="won", value_cents=9_900_000)
    ghost_open = api.deal(
        "GHOST open",
        organization_id=org["id"],
        main_contact_id=contact["id"],
        stage="negotiation",
        value_cents=7_700_000,
    )
    api.activity("GHOST deal note", deal_id=ghost_open["id"], follow_up_date=SOON)
    ghost_act = api.activity("GHOST activity", contact_id=contact["id"], follow_up_date=SOON)
    ghost_org_deal = api.deal("GHOST org deal", organization_id=ghost_org["id"], stage="qualified")

    api.delete(f"/api/organizations/{ghost_org['id']}")  # also deletes "GHOST org deal"
    api.delete(f"/api/contacts/{ghost_person['id']}")
    api.delete(f"/api/deals/{ghost_won['id']}")
    api.delete(f"/api/deals/{ghost_open['id']}")
    api.delete(f"/api/activities/{ghost_act['id']}")
    return {"org": org, "contact": contact, "won": won, "open": open_deal, "ghost_org_deal": ghost_org_deal}


def all_reads(api, w):
    paths = [
        "/api/organizations",
        "/api/contacts",
        "/api/contacts?status=lead",
        "/api/deals",
        "/api/dashboard",
        f"/api/organizations/{w['org']['id']}",
        f"/api/organizations/{w['org']['id']}/timeline",
        f"/api/organizations/{w['org']['id']}/delete-check",
        f"/api/contacts/{w['contact']['id']}",
        f"/api/contacts/{w['contact']['id']}/timeline",
        f"/api/contacts/{w['contact']['id']}/delete-check",
        f"/api/deals/{w['won']['id']}/timeline",
        f"/api/deals/{w['open']['id']}/timeline",
        "/api/organizations/duplicates?name=GHOST%20org",
        "/api/contacts/duplicates?email=ghost@example.com",
    ]
    return {p: api.get(p) for p in paths}


def test_no_read_shows_a_deleted_record(api, world):
    for path, body in all_reads(api, world).items():
        assert "GHOST" not in json.dumps(body), path


def test_deleted_records_are_404(client, world, api):
    assert client.get(f"/api/deals/{world['ghost_org_deal']['id']}").status_code == 404


def test_dashboard_figures_leave_deleted_records_out(api, world):
    d = api.get("/api/dashboard")
    k = d["kpis"]
    assert k["revenue_won_this_month_cents"] == 100_000
    assert k["deals_won_this_month"] == 1
    assert k["open_pipeline_cents"] == 50_000
    assert k["open_deal_count"] == 1
    assert k["expected_revenue_cents"] == 10_000
    assert d["monthly"][-1] == {"month": TODAY.strftime("%Y-%m"), "revenue_cents": 100_000, "deals_won": 1}
    funnel = {f["stage"]: f for f in d["funnel"]}
    assert funnel["won"]["count"] == 1 and funnel["won"]["value_cents"] == 100_000
    assert funnel["new"]["count"] == 2  # the live win and the live open deal
    pipeline = {p["stage"]: p for p in d["pipeline"]}
    assert pipeline["negotiation"]["count"] == 0 and pipeline["qualified"]["count"] == 0
    assert [f["description"] for f in d["follow_ups"]["overdue"]] == ["Live follow-up"]
    assert [f["description"] for f in d["follow_ups"]["upcoming"]] == ["Live soon"]


def test_counts_leave_deleted_records_out(api, world):
    org = next(o for o in api.get("/api/organizations") if o["name"] == "Live Org")
    assert org["contact_count"] == 1
    assert org["open_deal_count"] == 1
    check = api.get(f"/api/contacts/{world['contact']['id']}/delete-check")
    assert check["activity_count"] == 1
