from datetime import datetime

import psycopg
import pytest
from sqlalchemy import delete, insert, select
from sqlalchemy.pool import QueuePool

from backend import db, migrate

NOON = datetime(2026, 11, 30, 12, 0)


class TestThePostgresAddress:
    """Spec 3.2: psycopg 3 whatever form the address is pasted in, with SSL."""

    @pytest.mark.parametrize(
        "pasted",
        [
            "postgres://user:pw@db.example.com:5432/postgres",
            "postgresql://user:pw@db.example.com:5432/postgres",
            "postgresql+psycopg2://user:pw@db.example.com:5432/postgres",
        ],
    )
    def test_names_psycopg_3(self, pasted):
        url = db.postgres_url(pasted)
        assert url.drivername == "postgresql+psycopg"
        assert (url.host, url.port, url.database) == ("db.example.com", 5432, "postgres")

    def test_asks_for_ssl(self):
        url = db.postgres_url("postgresql://user:pw@db.example.com/postgres")
        assert url.query["sslmode"] == "require"

    def test_keeps_an_addresss_own_ssl_setting(self):
        url = db.postgres_url("postgresql://user:pw@db.example.com/postgres?sslmode=verify-full")
        assert url.query["sslmode"] == "verify-full"


def test_a_postgres_engine_keeps_at_most_10_connections_checked_before_use(monkeypatch):
    def no_connecting(*_args, **_kwargs):
        raise AssertionError("making the engine shouldn't connect")

    monkeypatch.setattr(psycopg, "connect", no_connecting)
    engine = db.make_engine("postgresql://user:pw@db.example.com/postgres")
    assert isinstance(engine.pool, QueuePool)
    assert engine.pool.size() == 10
    assert engine.pool._max_overflow == 0
    assert engine.pool._pre_ping


def test_sqlite_keeps_foreign_keys_on_even_after_migrating(database_url):
    """Without them, ON DELETE SET NULL silently does nothing. The migrations turn them off
    for their own transaction only."""
    engine = db.make_engine(database_url)
    with migrate.transaction(engine) as conn:
        migrate.upgrade(conn)
    with engine.begin() as conn:
        org_id = conn.execute(
            insert(db.organizations)
            .values(name="Gone Ltd", name_lower="gone ltd", created_at=NOON, updated_at=NOON)
            .returning(db.organizations.c.id)
        ).scalar_one()
        conn.execute(
            insert(db.contacts).values(
                name="Kept",
                name_lower="kept",
                organization_id=org_id,
                created_at=NOON,
                updated_at=NOON,
            )
        )
        conn.execute(delete(db.organizations).where(db.organizations.c.id == org_id))
    with engine.connect() as conn:
        assert conn.execute(select(db.contacts.c.organization_id)).scalar_one() is None
    engine.dispose()
