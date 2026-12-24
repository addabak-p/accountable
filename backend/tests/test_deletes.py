"""R17–R22: what each delete does to the linked records, in one transaction."""

import pytest
from sqlalchemy import select

from backend.app.db import activities, contacts, deals, organizations
from backend.app.services import organizations as org_service


def raw(engine, table, record_id):
    """The row as stored, deleted or not."""
    with engine.connect() as conn:
        return dict(conn.execute(select(table).where(table.c.id == record_id)).one()._mapping)


@pytest.fixture
def northwind(api):
    """Northwind with two contacts, three deals and activities on each.

    - Jane (Northwind) is the main contact of "Renewal" (Northwind) and "Side job" (no org).
    - Ali (Northwind) has nothing else.
    - "Northwind renewal" has Northwind and no main contact.
    """
    org = api.org("Northwind")
    jane = api.contact("Jane Doe", organization_id=org["id"])
    ali = api.contact("Ali", organization_id=org["id"])
    renewal = api.deal("Renewal", organization_id=org["id"], main_contact_id=jane["id"])
    side = api.deal("Side job", main_contact_id=jane["id"])
    lone = api.deal("Northwind renewal", organization_id=org["id"])
    acts = {
        "jane": api.activity("Called Jane", contact_id=jane["id"]),
        "renewal": api.activity("Sent quote", deal_id=renewal["id"]),
        "side": api.activity("Side note", deal_id=side["id"]),
        "lone": api.activity("Lone note", deal_id=lone["id"]),
    }
    return {"org": org, "jane": jane, "ali": ali, "renewal": renewal, "side": side, "lone": lone, "acts": acts}


# ---------- organization (R18) ----------


def test_organization_delete_check(api, northwind):
    check = api.get(f"/api/organizations/{northwind['org']['id']}/delete-check")
    assert check == {
        "name": "Northwind",
        "contacts_to_unlink": 2,
        "deals_to_unlink": 1,
        "deals_to_delete": [{"id": northwind["lone"]["id"], "name": "Northwind renewal"}],
        "activities_to_delete": 0,
    }


def test_organization_delete(client, api, engine, northwind):
    n = northwind
    api.delete(f"/api/organizations/{n['org']['id']}")
    assert raw(engine, organizations, n["org"]["id"])["deleted_at"] is not None
    # Contacts and deals stay, with no organization.
    assert api.get(f"/api/contacts/{n['jane']['id']}")["organization_id"] is None
    assert api.get(f"/api/contacts/{n['ali']['id']}")["organization_id"] is None
    assert api.get(f"/api/deals/{n['renewal']['id']}")["organization_id"] is None
    # The deal left with neither link is deleted, with its activities.
    assert client.get(f"/api/deals/{n['lone']['id']}").status_code == 404
    assert raw(engine, deals, n["lone"]["id"])["deleted_at"] is not None
    assert raw(engine, activities, n["acts"]["lone"]["id"])["deleted_at"] is not None
    # Everything else keeps its activities.
    for key in ("jane", "renewal", "side"):
        assert raw(engine, activities, n["acts"][key]["id"])["deleted_at"] is None


def test_organization_delete_check_ignores_deleted_records(api, northwind):
    api.delete(f"/api/contacts/{northwind['ali']['id']}")
    check = api.get(f"/api/organizations/{northwind['org']['id']}/delete-check")
    assert check["contacts_to_unlink"] == 1


def test_organization_delete_takes_the_kept_activities_of_its_deleted_contacts(api, engine, northwind):
    n = northwind
    other = api.contact("Other", organization_id=api.org("Elsewhere")["id"])
    elsewhere = api.activity("Kept elsewhere", contact_id=other["id"], follow_up_date="2026-12-15")
    ali = api.activity("Called Ali", contact_id=n["ali"]["id"])  # Ali isn't deleted
    late = api.activity("Ring Jane", contact_id=n["jane"]["id"], follow_up_date="2026-12-15")
    api.delete(f"/api/contacts/{n['jane']['id']}")
    api.delete(f"/api/contacts/{other['id']}")
    assert api.get(f"/api/organizations/{n['org']['id']}/delete-check")["activities_to_delete"] == 2

    api.delete(f"/api/organizations/{n['org']['id']}")
    for gone in (late, n["acts"]["jane"]):
        assert raw(engine, activities, gone["id"])["deleted_at"] is not None
    for kept in (elsewhere, ali):
        assert raw(engine, activities, kept["id"])["deleted_at"] is None
    upcoming = api.get("/api/dashboard")["follow_ups"]["upcoming"]
    assert [f["description"] for f in upcoming] == ["Kept elsewhere"]


# ---------- contact (R19) ----------


def test_contact_with_organization_delete_check(api, northwind):
    check = api.get(f"/api/contacts/{northwind['jane']['id']}/delete-check")
    assert check == {
        "name": "Jane Doe",
        "organization_name": "Northwind",
        "activity_count": 1,
        "activities": "kept",
        "deals_to_unlink": 1,
        "deals_to_delete": [{"id": northwind["side"]["id"], "name": "Side job"}],
    }


def test_contact_with_organization_delete_keeps_activities(client, api, engine, northwind):
    n = northwind
    api.delete(f"/api/contacts/{n['jane']['id']}")
    jane = raw(engine, contacts, n["jane"]["id"])
    assert jane["deleted_at"] is not None
    assert jane["organization_id"] == n["org"]["id"]  # kept, for the organization timeline
    assert raw(engine, activities, n["acts"]["jane"]["id"])["deleted_at"] is None
    # Her deals stay with no main contact; one left with neither link goes.
    assert api.get(f"/api/deals/{n['renewal']['id']}")["main_contact_id"] is None
    assert client.get(f"/api/deals/{n['side']['id']}").status_code == 404
    assert raw(engine, activities, n["acts"]["side"]["id"])["deleted_at"] is not None
    assert raw(engine, activities, n["acts"]["renewal"]["id"])["deleted_at"] is None


def test_contact_without_organization_delete_removes_activities(api, engine):
    solo = api.contact("Solo")
    act = api.activity("Called", contact_id=solo["id"])
    deal = api.deal("Solo deal", main_contact_id=solo["id"])
    deal_act = api.activity("Deal note", deal_id=deal["id"])
    check = api.get(f"/api/contacts/{solo['id']}/delete-check")
    assert check["activities"] == "deleted" and check["organization_name"] is None
    assert check["deals_to_delete"] == [{"id": deal["id"], "name": "Solo deal"}]
    api.delete(f"/api/contacts/{solo['id']}")
    assert raw(engine, activities, act["id"])["deleted_at"] is not None
    assert raw(engine, deals, deal["id"])["deleted_at"] is not None
    assert raw(engine, activities, deal_act["id"])["deleted_at"] is not None


# ---------- deal (R20) ----------


def test_deal_delete_check(api, northwind):
    api.activity("Another", deal_id=northwind["renewal"]["id"])
    check = api.get(f"/api/deals/{northwind['renewal']['id']}/delete-check")
    assert check == {"name": "Renewal", "activity_count": 2, "is_open": True}
    won = api.deal("Done", organization_id=northwind["org"]["id"], stage="won")
    assert api.get(f"/api/deals/{won['id']}/delete-check")["is_open"] is False


def test_deal_delete_removes_activities_and_keeps_history(api, engine, northwind):
    n = northwind
    api.delete(f"/api/deals/{n['renewal']['id']}")
    assert raw(engine, deals, n["renewal"]["id"])["deleted_at"] is not None
    assert raw(engine, activities, n["acts"]["renewal"]["id"])["deleted_at"] is not None
    assert raw(engine, activities, n["acts"]["jane"]["id"])["deleted_at"] is None


# ---------- activity (R21) ----------


def test_activity_delete(client, api, engine, northwind):
    act = northwind["acts"]["jane"]
    api.delete(f"/api/activities/{act['id']}")
    assert raw(engine, activities, act["id"])["deleted_at"] is not None
    assert client.get(f"/api/activities/{act['id']}").status_code == 404
    assert client.delete(f"/api/activities/{act['id']}").status_code == 404


# ---------- one transaction (R22) ----------


def test_failure_mid_delete_changes_nothing(client, api, engine, northwind, monkeypatch, caplog):
    n = northwind
    before = {
        "deals": api.get("/api/deals"),
        "contacts": api.get("/api/contacts"),
        "orgs": api.get("/api/organizations"),
        "lone_act": raw(engine, activities, n["acts"]["lone"]["id"]),
    }
    real = org_service.soft_delete
    calls = []

    def failing(conn, table, *where):
        real(conn, table, *where)
        calls.append(table.name)
        if table is organizations:  # the last step, after deals and contacts were changed
            raise RuntimeError("disk full")

    monkeypatch.setattr(org_service, "soft_delete", failing)
    response = client.delete(f"/api/organizations/{n['org']['id']}")
    assert response.status_code == 500
    assert response.json() == {"error": "Something went wrong. Try again."}
    assert calls == ["activities", "deals", "activities", "organizations"]
    assert api.get("/api/deals") == before["deals"]
    assert api.get("/api/contacts") == before["contacts"]
    assert api.get("/api/organizations") == before["orgs"]
    assert raw(engine, activities, n["acts"]["lone"]["id"]) == before["lone_act"]
