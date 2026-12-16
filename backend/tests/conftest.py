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
