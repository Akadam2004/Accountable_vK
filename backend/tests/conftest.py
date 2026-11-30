from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient

from backend import clock, db
from backend.main import create_app

FIXED_TODAY = date(2026, 11, 30)
FIXED_NOW = datetime(2026, 11, 30, 12, 0)


@pytest.fixture
def database_url(tmp_path) -> str:
    """A new SQLite file for each test, so the student's data is never touched."""
    return f"sqlite:///{tmp_path / 'test.db'}"


@pytest.fixture
def engine(database_url):
    engine = db.make_engine(database_url)
    yield engine
    engine.dispose()


@pytest.fixture
def client(database_url, engine):
    """An app on an empty database. The tables exist, so startup doesn't seed it."""
    db.create_schema(engine)
    with TestClient(create_app(database_url)) as test_client:
        yield test_client


@pytest.fixture
def seeded_client(database_url):
    """An app on a new database, which it fills with the sample data on startup."""
    with TestClient(create_app(database_url)) as test_client:
        yield test_client


@pytest.fixture
def fixed_today(monkeypatch) -> date:
    """Fix today at the mockup's day, 30 November 2026, and now at noon."""
    monkeypatch.setattr(clock, "today", lambda: FIXED_TODAY)
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW)
    return FIXED_TODAY


# ---------- Builders: create records through the API ----------


def _post(client, path, body):
    response = client.post(path, json=body)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def make_org(client):
    def make(**fields):
        return _post(client, "/api/organizations", {"name": "Northwind Ltd", **fields})

    return make


@pytest.fixture
def make_contact(client):
    def make(**fields):
        return _post(client, "/api/contacts", {"name": "Grace Liu", **fields})

    return make


@pytest.fixture
def make_deal(client):
    def make(**fields):
        return _post(
            client,
            "/api/deals",
            {"name": "Warehouse rollout", "stage": "new", "value": 10000, **fields},
        )

    return make


@pytest.fixture
def make_activity(client):
    def make(**fields):
        body = {
            "type": "note",
            "description": "Spoke to Grace.",
            "occurred_at": "2026-11-20T10:00:00",
            **fields,
        }
        return _post(client, "/api/activities", body)

    return make
