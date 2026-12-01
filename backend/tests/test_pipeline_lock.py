"""Changes that place a deal in a column run one at a time (spec 3.2, P6).

The tests run on SQLite, so the lock's real effect needs Postgres: these check that the
lock statement is Postgres's advisory lock, and that each change takes it first.
"""

import pytest
from sqlalchemy import event
from sqlalchemy.dialects import postgresql

from backend.crm import deals


def test_on_postgres_the_lock_is_an_advisory_lock_held_until_the_transaction_ends():
    statement = deals.pipeline_lock("postgresql")
    assert statement is not None
    sql = str(statement.compile(dialect=postgresql.dialect()))
    assert "pg_advisory_xact_lock" in sql


def test_sqlite_gets_no_lock_statement(client, make_deal):
    assert deals.pipeline_lock("sqlite") is None
    statements = []

    def record(_conn, _cursor, statement, *_args):
        statements.append(statement)

    event.listen(client.app.state.engine, "before_cursor_execute", record)
    make_deal()
    event.remove(client.app.state.engine, "before_cursor_execute", record)
    assert not any("advisory" in s for s in statements)


@pytest.fixture
def steps(client, monkeypatch):
    """The order things happen in: "lock" when the pipeline's lock is taken, and each SQL
    statement as it's sent."""
    taken: list[str] = []
    monkeypatch.setattr(deals, "_lock_pipeline", lambda _conn: taken.append("lock"))

    def record(_conn, _cursor, statement, *_args):
        taken.append(statement)

    engine = client.app.state.engine
    event.listen(engine, "before_cursor_execute", record)
    yield taken
    event.remove(engine, "before_cursor_execute", record)


def lock_comes_before_the_deals(steps: list[str]) -> bool:
    first = next(step for step in steps if step == "lock" or "deals" in step)
    return first == "lock"


@pytest.fixture
def deal(make_deal):
    return make_deal(stage="proposal")


def test_creating_a_deal_takes_the_lock_first(client, steps):
    client.post("/api/deals", json={"name": "New", "stage": "new", "value": 1})
    assert lock_comes_before_the_deals(steps)


def test_moving_a_deal_takes_the_lock_first(client, deal, steps):
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "after_id": None})
    assert lock_comes_before_the_deals(steps)


def test_a_stage_change_in_an_edit_takes_the_lock_first(client, deal, steps):
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation", "version": 1})
    assert lock_comes_before_the_deals(steps)


def test_an_edit_that_leaves_the_stage_takes_no_lock(client, deal, steps):
    client.patch(f"/api/deals/{deal['id']}", json={"value": 5, "version": 1})
    assert "lock" not in steps


def test_deleting_a_deal_takes_the_lock_first(client, deal, steps):
    client.delete(f"/api/deals/{deal['id']}", params={"version": 1})
    assert lock_comes_before_the_deals(steps)
