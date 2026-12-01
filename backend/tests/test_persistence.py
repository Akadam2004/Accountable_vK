from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, insert, inspect, select

from backend import db
from backend import main as main_module
from backend.main import create_app
from backend.tests.helpers import SUPABASE_URL, sign_in_as_stand_in, signed_in_app

NOON = datetime(2026, 11, 30, 12, 0)


def count(engine, table):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def start(database_url):
    with TestClient(create_app(database_url)):
        pass


def test_a_new_database_gets_the_sample_data_with_the_teammates(new_database_url):
    """A copy on this computer, as `npm run dev` runs it (spec N1, C24)."""
    start(new_database_url)
    engine = db.make_engine(new_database_url)
    assert count(engine, db.organizations) == 20
    assert count(engine, db.contacts) == 40
    assert count(engine, db.deals) == 60
    assert count(engine, db.users) == 4


def test_the_built_app_gets_the_sample_data_without_the_teammates(new_database_url, monkeypatch):
    """The shared copy on Supabase gets no made-up people (spec N15, C24)."""
    monkeypatch.setenv("ACCOUNTABLE_SERVE_FRONTEND", "1")
    monkeypatch.setenv("DATABASE_URL", new_database_url)
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
    start(new_database_url)
    engine = db.make_engine(new_database_url)
    assert count(engine, db.deals) == 60
    assert count(engine, db.users) == 0
    with engine.connect() as conn:
        for table in (db.organizations, db.contacts, db.deals, db.activities):
            known = select(func.count()).where(table.c.created_by.is_not(None))
            assert conn.execute(known).scalar_one() == 0, table.name


def test_an_empty_database_is_left_empty(database_url, engine):
    start(database_url)
    assert count(engine, db.organizations) == 0
    assert count(engine, db.deals) == 0


def test_an_existing_database_is_not_reseeded(new_database_url):
    start(new_database_url)
    engine = db.make_engine(new_database_url)
    with engine.begin() as conn:
        conn.execute(delete(db.activities))
        conn.execute(delete(db.deals).where(db.deals.c.name == "Driver app"))
    start(new_database_url)
    assert count(engine, db.deals) == 59
    assert count(engine, db.activities) == 0


def test_if_the_sample_data_fails_the_next_start_finds_no_tables_and_adds_it(
    new_database_url, monkeypatch
):
    """The migrations and the sample data are one transaction (spec N15)."""

    def failing_seed(*_args, **_kwargs):
        raise RuntimeError("The sample data failed part way.")

    monkeypatch.setattr(main_module, "seed", failing_seed)
    with pytest.raises(RuntimeError, match="failed part way"):
        start(new_database_url)
    engine = db.make_engine(new_database_url)
    assert inspect(engine).get_table_names() == []

    monkeypatch.undo()
    start(new_database_url)
    assert count(engine, db.deals) == 60


def test_dates_come_back_as_the_same_dates_and_times(engine):
    occurred = datetime(2026, 3, 12, 9, 5, 30)
    follow_up = date(2026, 3, 12)
    with engine.begin() as conn:
        org_id = conn.execute(
            insert(db.organizations).values(
                name="Dates Ltd", name_lower="dates ltd", created_at=occurred, updated_at=occurred
            )
        ).inserted_primary_key[0]
        contact_id = conn.execute(
            insert(db.contacts).values(
                name="Ada",
                name_lower="ada",
                organization_id=org_id,
                created_at=occurred,
                updated_at=occurred,
            )
        ).inserted_primary_key[0]
        conn.execute(
            insert(db.activities).values(
                type="note",
                description="Dates",
                occurred_at=occurred,
                follow_up_date=follow_up,
                contact_id=contact_id,
                created_at=occurred,
                updated_at=occurred,
            )
        )
    with engine.connect() as conn:
        row = conn.execute(select(db.activities)).one()
        contact = conn.execute(select(db.contacts)).one()
    assert row.occurred_at == occurred
    assert row.follow_up_date == follow_up
    assert type(row.follow_up_date) is date
    assert row.done is False
    assert row.version == 1
    assert contact.status == "lead"


def test_a_record_survives_a_restart(database_url, monkeypatch):
    with TestClient(signed_in_app(monkeypatch, database_url)) as first:
        sign_in_as_stand_in(first)
        org = first.post("/api/organizations", json={"name": "Restart Ltd"}).json()
        contact = first.post(
            "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
        ).json()
        first.post(
            "/api/activities",
            json={
                "type": "call",
                "description": "Before the restart",
                "occurred_at": "2026-03-12T09:05:30",
                "follow_up_date": "2026-03-12",
                "contact_id": contact["id"],
            },
        )
    with TestClient(signed_in_app(monkeypatch, database_url)) as second:
        sign_in_as_stand_in(second)
        assert second.get(f"/api/organizations/{org['id']}").json()["name"] == "Restart Ltd"
        activity = second.get(f"/api/activities?contact_id={contact['id']}").json()[0]
        assert activity["description"] == "Before the restart"
        # Dates and times come back exactly as they went in.
        assert activity["occurred_at"] == "2026-03-12T09:05:30"
        assert activity["follow_up_date"] == "2026-03-12"
