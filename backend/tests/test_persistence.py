from datetime import date, datetime

from fastapi.testclient import TestClient
from sqlalchemy import delete, func, insert, select

from backend import db
from backend.main import create_app


def count(engine, table):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def test_a_new_database_is_seeded_on_startup(database_url, engine):
    assert db.is_new(engine)
    with TestClient(create_app(database_url)):
        pass
    assert count(engine, db.organizations) == 20
    assert count(engine, db.contacts) == 40
    assert count(engine, db.deals) == 60


def test_an_empty_database_is_left_empty(database_url, engine):
    db.create_schema(engine)
    with TestClient(create_app(database_url)):
        pass
    assert count(engine, db.organizations) == 0
    assert count(engine, db.deals) == 0


def test_an_existing_database_is_not_reseeded(database_url, engine):
    with TestClient(create_app(database_url)):
        pass
    with engine.begin() as conn:
        conn.execute(delete(db.activities))
        conn.execute(delete(db.deals).where(db.deals.c.name == "Driver app"))
    with TestClient(create_app(database_url)):
        pass
    assert count(engine, db.deals) == 59
    assert count(engine, db.activities) == 0


def test_dates_come_back_as_the_same_dates_and_times(engine):
    db.create_schema(engine)
    occurred = datetime(2026, 3, 12, 9, 5, 30)
    follow_up = date(2026, 3, 12)
    with engine.begin() as conn:
        org_id = conn.execute(
            insert(db.organizations).values(
                name="Dates Ltd", created_at=occurred, updated_at=occurred
            )
        ).inserted_primary_key[0]
        contact_id = conn.execute(
            insert(db.contacts).values(
                name="Ada", organization_id=org_id, created_at=occurred, updated_at=occurred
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
    assert contact.status == "lead"


def test_foreign_keys_are_on_for_sqlite(engine):
    """Without the pragma, ON DELETE SET NULL silently does nothing."""
    db.create_schema(engine)
    now = datetime(2026, 11, 30, 12, 0)
    with engine.begin() as conn:
        org_id = conn.execute(
            insert(db.organizations).values(name="Gone Ltd", created_at=now, updated_at=now)
        ).inserted_primary_key[0]
        conn.execute(
            insert(db.contacts).values(
                name="Kept", organization_id=org_id, created_at=now, updated_at=now
            )
        )
        conn.execute(delete(db.organizations).where(db.organizations.c.id == org_id))
    with engine.connect() as conn:
        assert conn.execute(select(db.contacts.c.organization_id)).scalar_one() is None


def test_a_record_survives_a_restart(database_url, engine):
    db.create_schema(engine)  # start empty
    with TestClient(create_app(database_url)) as first:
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
    with TestClient(create_app(database_url)) as second:
        assert second.get(f"/api/organizations/{org['id']}").json()["name"] == "Restart Ltd"
        activity = second.get(f"/api/activities?contact_id={contact['id']}").json()[0]
        assert activity["description"] == "Before the restart"
        # Dates and times come back exactly as they went in.
        assert activity["occurred_at"] == "2026-03-12T09:05:30"
        assert activity["follow_up_date"] == "2026-03-12"
