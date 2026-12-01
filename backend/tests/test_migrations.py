"""Spec C25, 3.2, C22 and N16."""

import io
import re
from datetime import datetime

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory

from backend import db, migrate

NOON = datetime(2026, 11, 30, 12, 0)


def head() -> str:
    head = ScriptDirectory.from_config(migrate.config()).get_current_head()
    assert head is not None
    return head


def current(engine) -> str | None:
    with engine.connect() as conn:
        return MigrationContext.configure(conn).get_current_revision()


def upgrade(engine) -> bool:
    with migrate.transaction(engine) as conn:
        return migrate.upgrade(conn)


@pytest.fixture
def new_engine(new_database_url):
    engine = db.make_engine(new_database_url)
    yield engine
    engine.dispose()


def test_a_new_database_migrates_to_the_latest_and_says_it_was_new(new_engine):
    assert upgrade(new_engine) is True
    assert current(new_engine) == head()
    tables = set(sa.inspect(new_engine).get_table_names())
    assert tables == {"alembic_version", *db.metadata.tables}


def test_the_migrated_tables_match_the_code(new_engine):
    """Alembic finds no difference between the migrated tables and `db.metadata`."""
    upgrade(new_engine)
    with new_engine.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []


def test_running_it_again_changes_nothing(new_engine):
    upgrade(new_engine)
    assert upgrade(new_engine) is False
    assert current(new_engine) == head()


class TestADatabaseMadeBeforeMigrations:
    """A local database made before sign-in has the four tables and no `alembic_version`.
    It's marked as having run the first migration, then brought up to date (spec 3.2)."""

    @pytest.fixture
    def old_engine(self, new_engine):
        with migrate.transaction(new_engine) as conn:
            command.upgrade(migrate.config(conn), migrate.BEFORE_SIGN_IN)
            old = sa.MetaData()
            old.reflect(conn)
            orgs, contacts, deals = (old.tables[t] for t in ("organizations", "contacts", "deals"))
            stamps = {"created_at": NOON, "updated_at": NOON}
            org_id = conn.execute(
                sa.insert(orgs).values(name="Émile Studio", **stamps).returning(orgs.c.id)
            ).scalar_one()
            contact_id = conn.execute(
                sa.insert(contacts)
                .values(name="Ada LOVELACE", organization_id=org_id, **stamps)
                .returning(contacts.c.id)
            ).scalar_one()
            conn.execute(
                sa.insert(deals).values(
                    name="Big Rollout",
                    organization_id=org_id,
                    contact_id=contact_id,
                    stage="new",
                    value=1000,
                    probability=10,
                    position=0,
                    furthest_stage="new",
                    **stamps,
                )
            )
            old.tables["alembic_version"].drop(conn)
        return new_engine

    def rows(self, engine, table):
        with engine.connect() as conn:
            return [r._asdict() for r in conn.execute(sa.select(table))]

    def test_is_brought_up_to_date_and_not_called_new(self, old_engine):
        assert upgrade(old_engine) is False
        assert current(old_engine) == head()

    def test_keeps_its_records_and_their_links(self, old_engine):
        upgrade(old_engine)
        [org] = self.rows(old_engine, db.organizations)
        [contact] = self.rows(old_engine, db.contacts)
        [deal] = self.rows(old_engine, db.deals)
        assert org["name"] == "Émile Studio"
        assert contact["organization_id"] == org["id"]
        assert (deal["organization_id"], deal["contact_id"]) == (org["id"], contact["id"])

    def test_lower_cases_its_names_accented_letters_included(self, old_engine):
        upgrade(old_engine)
        lower = [
            r["name_lower"]
            for t in (db.organizations, db.contacts, db.deals)
            for r in self.rows(old_engine, t)
        ]
        assert lower == ["émile studio", "ada lovelace", "big rollout"]

    def test_every_record_is_at_version_1_with_no_one_known(self, old_engine):
        upgrade(old_engine)
        for table in (db.organizations, db.contacts, db.deals):
            for row in self.rows(old_engine, table):
                assert (row["version"], row["created_by"], row["updated_by"]) == (1, None, None)


def test_on_postgres_every_table_is_closed_to_supabases_data_api():
    """Alembic's offline mode writes the Postgres SQL with no database (spec C22, N16)."""
    output = io.StringIO()
    alembic_config = migrate.config()
    alembic_config.output_buffer = output
    command.upgrade(alembic_config, "head", sql=True)
    sql = output.getvalue()

    for table in ("alembic_version", *db.metadata.tables):
        assert re.search(rf"REVOKE ALL ON TABLE {table} FROM anon, authenticated;", sql), table
        assert re.search(rf"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;", sql), table
