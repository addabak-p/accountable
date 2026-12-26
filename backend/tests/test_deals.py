"""Deals: R9 (see test_validation), R11–R16 and concern 5."""

from datetime import date, timedelta

import pytest

from backend.app.main import create_app

from .conftest import TODAY

YESTERDAY = (TODAY - timedelta(days=1)).isoformat()
NEXT_MONTH = (TODAY + timedelta(days=30)).isoformat()


def history(api, deal_id):
    return [(h["from_stage"], h["to_stage"]) for h in api.get(f"/api/deals/{deal_id}/history")]


# ---------- create ----------


@pytest.mark.parametrize(
    "stage,probability",
    [("new", 5), ("qualified", 10), ("proposal", 20), ("negotiation", 40), ("won", 100), ("lost", 0)],
)
def test_new_deal_takes_its_stage_probability(api, stage, probability):
    assert api.deal(stage=stage)["probability"] == probability


def test_probability_set_on_create_is_kept(api):
    assert api.deal(stage="proposal", probability=35)["probability"] == 35


def test_create_writes_a_history_row_with_no_from_stage(api):
    deal = api.deal(stage="proposal")
    rows = api.get(f"/api/deals/{deal['id']}/history")
    assert [(r["from_stage"], r["to_stage"]) for r in rows] == [(None, "proposal")]
    assert rows[0]["changed_at"].startswith(TODAY.isoformat())


def test_deal_created_as_won_gets_today_unless_a_date_is_given(api):
    assert api.deal("A", stage="won")["close_date"] == TODAY.isoformat()
    assert api.deal("B", stage="lost", close_date=YESTERDAY)["close_date"] == YESTERDAY
    assert api.deal("C", stage="new")["close_date"] is None


def test_new_deal_goes_to_the_top_of_its_column(api):
    org = api.org()
    first = api.deal("First", organization_id=org["id"])
    second = api.deal("Second", organization_id=org["id"])
    assert second["position"] < first["position"]
    other = api.deal("Elsewhere", organization_id=org["id"], stage="won")
    assert other["position"] == 1.0


def test_list_and_page_carry_names_and_late_flag(api):
    org = api.org("Northwind")
    jane = api.contact("Jane")
    late = api.deal("Late", organization_id=org["id"], main_contact_id=jane["id"], close_date=YESTERDAY)
    assert late["organization_name"] == "Northwind" and late["main_contact_name"] == "Jane"
    assert late["late"] is True
    rows = {d["name"]: d for d in api.get("/api/deals")}
    assert rows["Late"]["late"] is True


@pytest.mark.parametrize(
    "stage,close,late",
    [
        ("proposal", YESTERDAY, True),
        ("proposal", TODAY.isoformat(), False),
        ("proposal", None, False),
        ("won", YESTERDAY, False),
        ("lost", YESTERDAY, False),
    ],
)
def test_late_rule(api, stage, close, late):
    assert api.deal(stage=stage, close_date=close)["late"] is late


# ---------- stage changes through PUT ----------


def test_stage_change_resets_probability(api):
    deal = api.deal(stage="new")
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, probability=50))
    assert deal["probability"] == 50  # set by hand, no stage change: kept
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, name="Renamed"))
    assert deal["probability"] == 50  # still kept
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage="proposal"))
    assert deal["probability"] == 20  # reset by the stage change
    assert history(api, deal["id"]) == [(None, "new"), ("new", "proposal")]


def test_probability_given_with_a_stage_change_is_kept(api):
    deal = api.deal(stage="new")
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage="proposal", probability=33))
    assert deal["probability"] == 33


def test_edit_without_stage_change_adds_no_history(api):
    deal = api.deal(stage="new")
    api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, name="Renamed", value_cents=500))
    assert history(api, deal["id"]) == [(None, "new")]


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_moving_into_won_or_lost_sets_close_date_to_today(api, closed):
    deal = api.deal(stage="negotiation", close_date=NEXT_MONTH)
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage=closed))
    assert deal["close_date"] == TODAY.isoformat()
    assert deal["probability"] == (100 if closed == "won" else 0)
    # The date can be edited afterwards (R13).
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, close_date=YESTERDAY))
    assert deal["close_date"] == YESTERDAY


def test_close_date_given_in_the_same_edit_as_won_is_kept(api):
    deal = api.deal(stage="negotiation", close_date=NEXT_MONTH)
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage="won", close_date=YESTERDAY))
    assert deal["close_date"] == YESTERDAY


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_clearing_the_close_date_while_closing_gives_today(api, closed):
    deal = api.deal(stage="negotiation", close_date=NEXT_MONTH)
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage=closed, close_date=None))
    assert deal["close_date"] == TODAY.isoformat()


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_clearing_the_close_date_of_a_closed_deal_gives_today(api, closed):
    deal = api.deal(stage=closed, close_date=YESTERDAY)
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, close_date=None))
    assert deal["close_date"] == TODAY.isoformat()


def test_clearing_the_close_date_of_an_open_deal_leaves_it_empty(api):
    deal = api.deal(stage="proposal", close_date=NEXT_MONTH)
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, close_date=None))
    assert deal["close_date"] is None


def test_won_to_lost_is_not_a_reopen(api):
    deal = api.deal(stage="won", close_date="2026-11-01")
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage="lost"))
    assert deal["stage"] == "lost"
    assert deal["close_date"] == TODAY.isoformat()
    assert deal["probability"] == 0
    assert history(api, deal["id"]) == [(None, "won"), ("won", "lost")]


# ---------- reopening (R15) ----------


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_unconfirmed_reopen_gets_409_and_changes_nothing(client, api, closed):
    deal = api.deal(stage=closed, close_date=YESTERDAY)
    response = client.put(f"/api/deals/{deal['id']}", json=api.deal_body(deal, stage="proposal"))
    assert response.status_code == 409
    assert response.json()["needs_confirmation"] == "reopen"
    assert "error" in response.json()
    after = api.get(f"/api/deals/{deal['id']}")
    assert after == deal
    assert history(api, deal["id"]) == [(None, closed)]


def test_confirmed_reopen_without_a_date_clears_the_close_date(api):
    deal = api.deal(stage="won", close_date=YESTERDAY)
    deal = api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage="proposal", confirm_reopen=True))
    assert deal["stage"] == "proposal"
    assert deal["close_date"] is None
    assert deal["probability"] == 20
    assert history(api, deal["id"]) == [(None, "won"), ("won", "proposal")]


def test_confirmed_reopen_with_a_new_close_date(api):
    deal = api.deal(stage="lost", close_date=YESTERDAY)
    body = api.deal_body(deal, stage="negotiation", confirm_reopen=True, new_close_date=NEXT_MONTH)
    deal = api.put(f"/api/deals/{deal['id']}", body)
    assert deal["close_date"] == NEXT_MONTH
    assert deal["probability"] == 40


def test_reopen_through_move_needs_confirmation_too(api):
    deal = api.deal(stage="won", close_date=YESTERDAY)
    response = api.move(deal["id"], stage="new")
    assert response.status_code == 409
    assert response.json()["needs_confirmation"] == "reopen"
    assert api.get(f"/api/deals/{deal['id']}")["stage"] == "won"
    moved = api.move(deal["id"], stage="new", confirm_reopen=True, new_close_date=NEXT_MONTH).json()
    assert (moved["stage"], moved["close_date"], moved["probability"]) == ("new", NEXT_MONTH, 5)
    assert history(api, deal["id"]) == [(None, "won"), ("won", "new")]


def test_won_to_lost_through_move_needs_no_confirmation(api):
    deal = api.deal(stage="won", close_date=YESTERDAY)
    moved = api.move(deal["id"], stage="lost").json()
    assert (moved["stage"], moved["close_date"]) == ("lost", TODAY.isoformat())


# ---------- history (R14) ----------


def test_every_kind_of_stage_change_adds_one_history_row(api):
    deal = api.deal(stage="new")
    api.move(deal["id"], stage="qualified")  # board or keyboard or Move to…
    deal = api.get(f"/api/deals/{deal['id']}")
    api.put(f"/api/deals/{deal['id']}", api.deal_body(deal, stage="proposal"))  # edit form
    api.move(deal["id"], stage="won")
    api.move(deal["id"], stage="won")  # same column: not a stage change
    rows = api.get(f"/api/deals/{deal['id']}/history")
    assert [(r["from_stage"], r["to_stage"]) for r in rows] == [
        (None, "new"),
        ("new", "qualified"),
        ("qualified", "proposal"),
        ("proposal", "won"),
    ]
    assert all(set(r) == {"id", "deal_id", "from_stage", "to_stage", "changed_at"} for r in rows)


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_history_has_no_write_route(client, api, method):
    deal = api.deal()
    response = client.request(method, f"/api/deals/{deal['id']}/history", json={"to_stage": "won"})
    assert response.status_code == 405
    assert history(api, deal["id"]) == [(None, "new")]


def test_no_route_in_the_app_writes_history():
    # From the OpenAPI schema: app.routes holds included routers, not their routes.
    paths = create_app().openapi()["paths"]
    history_routes = {path: set(methods) for path, methods in paths.items() if "history" in path}
    assert history_routes == {"/api/deals/{deal_id}/history": {"get"}}


def test_history_of_a_deleted_deal_is_404_but_kept_in_the_database(client, api, engine):
    from sqlalchemy import func, select

    from backend.app.db import deal_stage_history

    deal = api.deal()
    api.delete(f"/api/deals/{deal['id']}")
    assert client.get(f"/api/deals/{deal['id']}/history").status_code == 404
    with engine.connect() as conn:
        count = conn.execute(
            select(func.count()).select_from(deal_stage_history).where(deal_stage_history.c.deal_id == deal["id"])
        ).scalar_one()
    assert count == 1


def test_deal_dates_are_iso(api):
    deal = api.deal(close_date=NEXT_MONTH)
    assert date.fromisoformat(deal["close_date"]) == TODAY + timedelta(days=30)
