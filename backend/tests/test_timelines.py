"""Timelines (R28–R30, concerns 2, 3 and 13)."""

from datetime import datetime, timedelta

import pytest

from .conftest import TODAY


def at(days_ago: float) -> str:
    moment = datetime.combine(TODAY, datetime.min.time()).replace(hour=12) - timedelta(days=days_ago)
    return moment.isoformat()


def summary(entries):
    return [e["description"] if e["kind"] == "activity" else f"{e['from_stage']}->{e['to_stage']}" for e in entries]


@pytest.fixture
def northwind(api):
    org = api.org("Northwind")
    jane = api.contact("Jane Doe", organization_id=org["id"])
    ali = api.contact("Ali", organization_id=org["id"])
    deal = api.deal("Renewal", organization_id=org["id"], main_contact_id=ali["id"], stage="proposal")
    other_org = api.org("Elsewhere")
    elsewhere = api.deal("Elsewhere deal", organization_id=other_org["id"])
    api.activity("Jane intro", contact_id=jane["id"], happened_at=at(10))
    api.activity("Ali call", contact_id=ali["id"], happened_at=at(8))
    api.activity("Renewal quote", deal_id=deal["id"], happened_at=at(5), type="email")
    api.activity("Not ours", deal_id=elsewhere["id"], happened_at=at(4))
    return {"org": org, "jane": jane, "ali": ali, "deal": deal, "elsewhere": elsewhere}


def test_organization_timeline(api, northwind):
    entries = api.get(f"/api/organizations/{northwind['org']['id']}/timeline")
    # Stage changes happened today, so they come first; then activities newest first.
    assert summary(entries) == ["None->proposal", "Renewal quote", "Ali call", "Jane intro"]
    stage = entries[0]
    assert stage["kind"] == "stage" and stage["deal"] == {"id": northwind["deal"]["id"], "name": "Renewal"}


def test_organization_timeline_keeps_deleted_contacts_activities(api, northwind):
    api.delete(f"/api/contacts/{northwind['jane']['id']}")
    entries = api.get(f"/api/organizations/{northwind['org']['id']}/timeline")
    jane_entry = next(e for e in entries if e["kind"] == "activity" and e["description"] == "Jane intro")
    assert jane_entry["contact"] == {"id": northwind["jane"]["id"], "name": "Jane Doe", "deleted": True}
    assert jane_entry["organization"] == {"id": northwind["org"]["id"], "name": "Northwind"}


def test_kept_activity_can_be_edited_marked_done_and_deleted(api, northwind):
    """Concern 3: from the organization timeline."""
    act = api.activity("Follow up", contact_id=northwind["jane"]["id"], follow_up_date=TODAY.isoformat())
    api.delete(f"/api/contacts/{northwind['jane']['id']}")
    body = {"type": "note", "contact_id": northwind["jane"]["id"], "description": "Edited"}
    assert api.put(f"/api/activities/{act['id']}", body)["description"] == "Edited"
    assert api.c.post(f"/api/activities/{act['id']}/done").json()["done"] is True
    api.delete(f"/api/activities/{act['id']}")


def test_new_activity_on_a_deleted_contact_is_refused(client, northwind, api):
    api.delete(f"/api/contacts/{northwind['jane']['id']}")
    body = {"type": "note", "contact_id": northwind["jane"]["id"], "description": "x"}
    assert client.post("/api/activities", json=body).status_code == 422


def test_contact_timeline_includes_main_contact_deal_activities(api, northwind):
    entries = api.get(f"/api/contacts/{northwind['ali']['id']}/timeline")
    assert summary(entries) == ["Renewal quote", "Ali call"]
    assert entries[0]["deal"] == {"id": northwind["deal"]["id"], "name": "Renewal"}
    assert all(e["kind"] == "activity" for e in entries)


def test_deal_activities_follow_the_current_main_contact(api, northwind):
    """Concern 13: worked out when read, never copied."""
    deal = api.get(f"/api/deals/{northwind['deal']['id']}")
    api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, main_contact_id=northwind["jane"]["id"]))
    assert summary(api.get(f"/api/contacts/{northwind['ali']['id']}/timeline")) == ["Ali call"]
    assert summary(api.get(f"/api/contacts/{northwind['jane']['id']}/timeline")) == ["Renewal quote", "Jane intro"]
    api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, main_contact_id=None))
    assert summary(api.get(f"/api/contacts/{northwind['jane']['id']}/timeline")) == ["Jane intro"]


def test_activity_on_a_contact_shows_only_on_that_contact(api, northwind):
    assert "Ali call" not in summary(api.get(f"/api/contacts/{northwind['jane']['id']}/timeline"))
    assert "Ali call" not in summary(api.get(f"/api/deals/{northwind['deal']['id']}/timeline"))


def test_deal_timeline_has_activities_and_stage_changes(api, northwind):
    deal_id = northwind["deal"]["id"]
    api.move(deal_id, stage="negotiation")
    api.activity("Latest", deal_id=deal_id, happened_at=at(-1))  # tomorrow: after the move
    entries = api.get(f"/api/deals/{deal_id}/timeline")
    assert summary(entries) == ["Latest", "proposal->negotiation", "None->proposal", "Renewal quote"]


def test_timeline_entry_shape(api, northwind):
    act = api.activity(
        "With follow-up", deal_id=northwind["deal"]["id"], follow_up_date="2026-12-20", happened_at=at(1)
    )
    entry = next(
        e
        for e in api.get(f"/api/deals/{northwind['deal']['id']}/timeline")
        if e.get("id") == act["id"] and e["kind"] == "activity"
    )
    assert entry == {
        "kind": "activity",
        "id": act["id"],
        "type": "call",
        "description": "With follow-up",
        "at": at(1),
        "follow_up_date": "2026-12-20",
        "done": False,
        "contact": None,
        "deal": {"id": northwind["deal"]["id"], "name": "Renewal"},
        "organization": None,
    }


def test_timelines_of_deleted_records_are_404(client, api, northwind):
    api.delete(f"/api/deals/{northwind['deal']['id']}")
    assert client.get(f"/api/deals/{northwind['deal']['id']}/timeline").status_code == 404
    entries = api.get(f"/api/organizations/{northwind['org']['id']}/timeline")
    assert "Renewal quote" not in summary(entries)
    assert not any(e["kind"] == "stage" for e in entries)


def test_activity_times_keep_local_time(api, northwind):
    act = api.activity("Zoned", contact_id=northwind["ali"]["id"], happened_at="2026-12-10T09:30:00")
    assert act["happened_at"] == "2026-12-10T09:30:00"
    default = api.activity("Now", contact_id=northwind["ali"]["id"])
    assert default["happened_at"].startswith(TODAY.isoformat())
