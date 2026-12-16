"""Every test gets its own database file and a fixed "today" (R4).

The default database (data/accountable.db) is never opened by the tests.
"""

from __future__ import annotations

from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import config, db
from backend.app.main import create_app

TODAY = date(2026, 12, 14)
BASE_URL = "http://127.0.0.1:8000"


@pytest.fixture(autouse=True)
def test_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    assert config.db_path() != config.DEFAULT_DB
    yield path
    db.get_engine().dispose()


@pytest.fixture
def engine(test_db):
    db.init_db()
    return db.get_engine()


@pytest.fixture
def client(engine):
    """A client on an empty database (no sample data). The lifespan is not run."""
    return TestClient(create_app(), base_url=BASE_URL, raise_server_exceptions=False)


@pytest.fixture
def seeded_client(test_db):
    """A client whose app has started, so a new database gets the sample data."""
    with TestClient(create_app(), base_url=BASE_URL, raise_server_exceptions=False) as c:
        yield c


class Api:
    """Small factories that go through the real API."""

    def __init__(self, client: TestClient) -> None:
        self.c = client

    def _ok(self, response, status=(200, 201)):
        assert response.status_code in status, (response.status_code, response.text)
        return response.json() if response.content else None

    def org(self, name: str = "Northwind", **fields):
        return self._ok(self.c.post("/api/organizations", json={"name": name, **fields}))

    def contact(self, name: str = "Jane Doe", **fields):
        return self._ok(self.c.post("/api/contacts", json={"name": name, **fields}))

    def deal(self, name: str = "Rollout", **fields):
        if "organization_id" not in fields and "main_contact_id" not in fields:
            fields["organization_id"] = self.org(f"{name} Ltd")["id"]
        return self._ok(self.c.post("/api/deals", json={"name": name, **fields}))

    def activity(self, description: str = "Called", **fields):
        fields.setdefault("type", "call")
        return self._ok(self.c.post("/api/activities", json={"description": description, **fields}))

    def get(self, path: str):
        return self._ok(self.c.get(path), status=(200,))

    def put(self, path: str, body: dict):
        return self._ok(self.c.put(path, json=body), status=(200,))

    def move(self, deal_id: int, **body):
        return self.c.post(f"/api/deals/{deal_id}/move", json=body)

    def delete(self, path: str):
        response = self.c.delete(path)
        assert response.status_code == 204, (response.status_code, response.text)

    def deal_body(self, deal: dict, **changes) -> dict:
        """A PUT body from a deal as read, with probability left to the rules."""
        body = {
            "name": deal["name"],
            "organization_id": deal["organization_id"],
            "main_contact_id": deal["main_contact_id"],
            "stage": deal["stage"],
            "value_cents": deal["value_cents"],
            "close_date": deal["close_date"],
        }
        body.update(changes)
        return body


@pytest.fixture
def api(client) -> Api:
    return Api(client)
