"""R3, R4, R52 and R53."""

from __future__ import annotations

from collections import Counter
from datetime import timedelta
from itertools import pairwise

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update

from backend.app import config, db, seed
from backend.app.db import activities, contacts, deal_stage_history, deals, organizations
from backend.app.main import create_app
from backend.app.stages import OPEN_STAGES, STAGES

from .conftest import BASE_URL, TODAY


def rows(engine, table):
    with engine.connect() as conn:
        return [dict(r._mapping) for r in conn.execute(select(table))]


@pytest.fixture
def sample(engine):
    seed.load_sample(engine)
    return engine


def test_sample_counts(sample):
    counts = db.record_counts(sample)
    assert 20 <= counts["organizations"] <= 30
    assert 70 <= counts["contacts"] <= 90
    assert 55 <= counts["deals"] <= 65
    assert 140 <= counts["activities"] <= 160


def test_organizations_span_six_or_more_industries(sample):
    assert len({o["industry"] for o in rows(sample, organizations) if o["industry"]}) >= 6


def test_contacts_cover_all_statuses_and_some_have_no_organization(sample):
    people = rows(sample, contacts)
    assert set(Counter(c["status"] for c in people)) == {"lead", "qualified", "customer"}
    assert sum(1 for c in people if c["organization_id"] is None) >= 2


def test_deals_cover_every_stage_and_missing_links(sample):
    all_deals = rows(sample, deals)
    assert {d["stage"] for d in all_deals} == set(STAGES)
    assert any(d["main_contact_id"] is None for d in all_deals)
    assert any(d["organization_id"] is None for d in all_deals)
    assert all(d["organization_id"] or d["main_contact_id"] for d in all_deals)


def test_closed_deals_spread_over_the_past_12_months(sample):
    closed = [d for d in rows(sample, deals) if d["stage"] in ("won", "lost")]
    assert all(TODAY - timedelta(days=365) <= d["close_date"] <= TODAY for d in closed)
    assert len({(d["close_date"].year, d["close_date"].month) for d in closed}) >= 9
    won_this_month = [d for d in closed if d["stage"] == "won" and d["close_date"].month == TODAY.month]
    assert won_this_month


def test_open_deals_close_in_the_next_four_months_and_some_are_late(sample):
    open_deals = [d for d in rows(sample, deals) if d["stage"] in OPEN_STAGES]
    late = [d for d in open_deals if d["close_date"] and d["close_date"] < TODAY]
    assert 4 <= len(late) <= 6
    future = [d for d in open_deals if d["close_date"] and d["close_date"] >= TODAY]
    assert all(d["close_date"] <= TODAY + timedelta(days=4 * 31) for d in future)


def test_every_deal_has_a_history_that_matches_its_stage(sample):
    history = sorted(rows(sample, deal_stage_history), key=lambda h: (h["deal_id"], h["changed_at"]))
    by_deal: dict[int, list] = {}
    for h in history:
        by_deal.setdefault(h["deal_id"], []).append(h)
    for deal in rows(sample, deals):
        steps = by_deal[deal["id"]]
        assert steps[0]["from_stage"] is None
        assert steps[-1]["to_stage"] == deal["stage"]
        for before, after in pairwise(steps):
            assert after["from_stage"] == before["to_stage"]
        assert all(h["changed_at"] <= config.now() for h in steps)


def test_one_deal_was_reopened(sample):
    reopens = [
        h
        for h in rows(sample, deal_stage_history)
        if h["from_stage"] in ("won", "lost") and h["to_stage"] in OPEN_STAGES
    ]
    assert len(reopens) == 1


def test_follow_ups_overdue_due_this_week_and_done(sample):
    acts = rows(sample, activities)
    overdue = [a for a in acts if a["follow_up_date"] and not a["done"] and a["follow_up_date"] < TODAY]
    upcoming = [
        a
        for a in acts
        if a["follow_up_date"] and not a["done"] and TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=7)
    ]
    done = [a for a in acts if a["follow_up_date"] and a["done"]]
    assert overdue and upcoming and done


def test_one_deleted_contact_with_kept_activities(sample):
    deleted = [c for c in rows(sample, contacts) if c["deleted_at"] is not None]
    assert len(deleted) == 1
    assert deleted[0]["organization_id"] is not None
    kept = [a for a in rows(sample, activities) if a["contact_id"] == deleted[0]["id"]]
    assert kept and all(a["deleted_at"] is None for a in kept)
    assert not any(d["main_contact_id"] == deleted[0]["id"] for d in rows(sample, deals))


def test_positions_are_unique_within_a_stage(sample):
    seen = Counter((d["stage"], d["position"]) for d in rows(sample, deals))
    assert max(seen.values()) == 1


def test_websites_are_http_or_https(sample):
    assert all(o["website"] is None or o["website"].startswith("https://") for o in rows(sample, organizations))


# ---------- the reset command (R3, concern 18) ----------


def _mark_first_org(engine, name="Changed by the user"):
    with engine.begin() as conn:
        conn.execute(update(organizations).where(organizations.c.id == 1).values(name=name))


def _first_org_name(engine):
    with engine.connect() as conn:
        return conn.execute(select(organizations.c.name).where(organizations.c.id == 1)).scalar_one()


@pytest.mark.parametrize("answer", ["no", "", "y", "YES please"])
def test_reset_refuses_without_yes(sample, monkeypatch, capsys, answer):
    _mark_first_org(sample)
    monkeypatch.setattr("builtins.input", lambda _prompt="": answer)
    assert seed.main([]) == 1
    out = capsys.readouterr().out
    assert "replaces all" in out and "Nothing was changed." in out
    assert _first_org_name(sample) == "Changed by the user"


def test_reset_refuses_when_no_answer_can_be_read(sample, monkeypatch):
    _mark_first_org(sample)

    def no_input(_prompt=""):
        raise EOFError

    monkeypatch.setattr("builtins.input", no_input)
    assert seed.main([]) == 1
    assert _first_org_name(sample) == "Changed by the user"


def test_reset_with_typed_yes(sample, monkeypatch):
    _mark_first_org(sample)
    monkeypatch.setattr("builtins.input", lambda _prompt="": "yes")
    assert seed.main([]) == 0
    assert _first_org_name(sample) == "Halden Logistics"


def test_reset_with_yes_flag_asks_nothing(sample, monkeypatch):
    _mark_first_org(sample)

    def fail(_prompt=""):
        raise AssertionError("asked a question")

    monkeypatch.setattr("builtins.input", fail)
    assert seed.main(["--yes"]) == 0
    assert _first_org_name(sample) == "Halden Logistics"


def test_reset_on_a_new_database_does_not_ask(test_db, monkeypatch):
    def fail(_prompt=""):
        raise AssertionError("asked a question")

    monkeypatch.setattr("builtins.input", fail)
    assert seed.main([]) == 0
    assert db.record_counts()["deals"] > 0


# ---------- first start (R3) and the test database (R4) ----------


def test_new_database_is_filled_on_first_start(test_db):
    assert not test_db.exists()
    with TestClient(create_app(), base_url=BASE_URL):
        pass
    assert db.record_counts()["organizations"] == 25


def test_restart_keeps_changes(test_db):
    with TestClient(create_app(), base_url=BASE_URL):
        pass
    engine = db.get_engine()
    _mark_first_org(engine)
    with TestClient(create_app(), base_url=BASE_URL):
        pass
    assert _first_org_name(engine) == "Changed by the user"


def test_tests_never_touch_the_user_database(test_db):
    before = config.DEFAULT_DB.stat().st_mtime_ns if config.DEFAULT_DB.exists() else None
    seed.main(["--yes"])
    after = config.DEFAULT_DB.stat().st_mtime_ns if config.DEFAULT_DB.exists() else None
    assert config.db_path() == test_db
    assert before == after


# ---------- large data (R53) ----------


def test_large_seed(engine):
    seed.load_sample(engine, large=True)
    with engine.connect() as conn:
        live_contacts = conn.execute(db.live_contacts(func.count())).scalar_one()
        live_deals = conn.execute(db.live_deals(func.count())).scalar_one()
    assert live_contacts >= 4999  # one sample contact is deleted
    assert live_deals == 2000


@pytest.mark.parametrize("large", [False, True])
def test_seeded_emails_are_valid(engine, large):
    # The API's own rule: names with more than two words once gave "adam.andersen 1412@…".
    from backend.app.schemas import EMAIL_RE

    seed.load_sample(engine, large=large)
    bad = [c["email"] for c in rows(engine, contacts) if c["email"] is not None and not EMAIL_RE.match(c["email"])]
    assert bad == []


# ---------- the database rules ----------


def test_database_refuses_a_live_deal_with_no_links(sample):
    from sqlalchemy.exc import IntegrityError

    with pytest.raises(IntegrityError), sample.begin() as conn:
        conn.execute(update(deals).where(deals.c.id == 1).values(organization_id=None, main_contact_id=None))


def test_database_allows_a_deleted_deal_with_no_links(sample):
    with sample.begin() as conn:
        conn.execute(
            update(deals)
            .where(deals.c.id == 1)
            .values(organization_id=None, main_contact_id=None, deleted_at=config.now())
        )


def test_database_refuses_an_activity_with_both_links(sample):
    from sqlalchemy.exc import IntegrityError

    with pytest.raises(IntegrityError), sample.begin() as conn:
        conn.execute(update(activities).where(activities.c.id == 1).values(contact_id=1, deal_id=1))


def test_foreign_keys_are_enforced(sample):
    from sqlalchemy.exc import IntegrityError

    with pytest.raises(IntegrityError), sample.begin() as conn:
        conn.execute(update(contacts).where(contacts.c.id == 1).values(organization_id=9999))
