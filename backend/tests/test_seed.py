import os
import subprocess
import sys
from collections import Counter
from datetime import date, datetime, timedelta
from itertools import pairwise

import pytest
from sqlalchemy import func, insert, select

from backend import db
from backend.config import REPO_ROOT
from backend.crm.dashboard import window_start
from backend.crm.stages import STAGE_RANK, STAGES, is_late
from backend.seed import seed
from backend.seed_data import RECENT_ACTIVITIES, RECENT_STAGE_CHANGES

# The mockup's day, and the month edges that could break a 12-month window.
SEED_DAYS = [
    date(2026, 11, 30),
    date(2027, 1, 1),
    date(2028, 2, 29),
    date(2027, 3, 1),
    date(2027, 3, 31),
]
NOON = datetime(2026, 11, 30, 12, 0)


def seeded(engine, today):
    db.create_schema(engine)
    with engine.begin() as conn:
        counts = seed(conn, today)
    return counts


def rows(engine, table):
    with engine.connect() as conn:
        return [r._asdict() for r in conn.execute(select(table).order_by(table.c.id))]


def count(engine, table):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


@pytest.fixture(params=SEED_DAYS, ids=str)
def seed_day(request):
    return request.param


class TestTheSampleData:
    """The same checks on the mockup's day and on each month edge."""

    def test_organizations(self, engine, seed_day):
        seeded(engine, seed_day)
        orgs = rows(engine, db.organizations)
        assert len(orgs) == 20
        assert len({o["industry"] for o in orgs}) >= 6

    def test_contacts(self, engine, seed_day):
        seeded(engine, seed_day)
        contacts = rows(engine, db.contacts)
        assert len(contacts) == 40
        statuses = Counter(c["status"] for c in contacts)
        assert set(statuses) == {"lead", "qualified", "customer"}
        assert all(12 <= n <= 15 for n in statuses.values()), statuses
        assert sum(1 for c in contacts if c["organization_id"] is not None) == 36
        assert sum(1 for c in contacts if c["organization_id"] is None) == 4

    def test_deals(self, engine, seed_day):
        seeded(engine, seed_day)
        deals = rows(engine, db.deals)
        assert len(deals) == 60
        assert Counter(d["stage"] for d in deals) == {
            "new": 6,
            "qualified": 5,
            "proposal": 4,
            "negotiation": 3,
            "won": 24,
            "lost": 18,
        }
        assert all(2000 <= d["value"] <= 150000 for d in deals)

    def test_positions_number_each_column_from_0(self, engine, seed_day):
        seeded(engine, seed_day)
        deals = rows(engine, db.deals)
        for stage in STAGES:
            positions = sorted(d["position"] for d in deals if d["stage"] == stage)
            assert positions == list(range(len(positions)))

    def test_won_and_lost_run_newest_first(self, engine, seed_day):
        seeded(engine, seed_day)
        deals = rows(engine, db.deals)
        for stage in ("won", "lost"):
            column = sorted((d for d in deals if d["stage"] == stage), key=lambda d: d["position"])
            dates = [d["close_date"] for d in column]
            assert dates == sorted(dates, reverse=True)

    def test_activities(self, engine, seed_day):
        seeded(engine, seed_day)
        activities = rows(engine, db.activities)
        types = Counter(a["type"] for a in activities)
        assert types["note"] + types["call"] + types["email"] == 80
        assert types["note"] and types["call"] and types["email"]
        assert all(a["contact_id"] or a["deal_id"] for a in activities)

    def test_every_month_has_won_and_lost_deals(self, engine, seed_day):
        seeded(engine, seed_day)
        deals = rows(engine, db.deals)
        start = window_start(seed_day)
        months = []
        year, month = start.year, start.month
        for _ in range(12):
            months.append((year, month))
            year, month = (year + 1, 1) if month == 12 else (year, month + 1)
        for stage in ("won", "lost"):
            closed = [d for d in deals if d["stage"] == stage]
            assert all(start <= d["close_date"] <= seed_day for d in closed)
            in_month = Counter((d["close_date"].year, d["close_date"].month) for d in closed)
            assert all(in_month[m] >= 1 for m in months), (stage, in_month)

    def test_every_deal_was_created_in_the_last_12_months(self, engine, seed_day):
        seeded(engine, seed_day)
        start = window_start(seed_day)
        assert all(start <= d["created_at"].date() <= seed_day for d in rows(engine, db.deals))

    def test_late_deals_and_follow_ups(self, engine, seed_day):
        seeded(engine, seed_day)
        late = [d for d in rows(engine, db.deals) if is_late(d["stage"], d["close_date"], seed_day)]
        assert len(late) == 3

        waiting = [a for a in rows(engine, db.activities) if a["follow_up_date"] and not a["done"]]
        overdue = [a for a in waiting if a["follow_up_date"] < seed_day]
        due_today = [a for a in waiting if a["follow_up_date"] == seed_day]
        next_week = [
            a for a in waiting if seed_day < a["follow_up_date"] <= seed_day + timedelta(days=7)
        ]
        assert (len(overdue), len(due_today), len(next_week)) == (4, 1, 4)

    def test_stage_changes_agree_with_each_deal(self, engine, seed_day):
        seeded(engine, seed_day)
        changes: dict[int, list] = {}
        for a in rows(engine, db.activities):
            if a["type"] == "stage_change":
                assert a["contact_id"] is None, "stage changes are linked to the deal only"
                changes.setdefault(a["deal_id"], []).append(a)

        for deal in rows(engine, db.deals):
            entries = sorted(changes.get(deal["id"], []), key=lambda a: (a["occurred_at"], a["id"]))
            if deal["stage"] == "new":
                assert entries == []
                assert deal["furthest_stage"] == "new"
                continue
            # A chain from New to the deal's stage, each entry starting where the last ended.
            assert entries[0]["from_stage"] == "new"
            assert entries[-1]["to_stage"] == deal["stage"]
            for before, after in pairwise(entries):
                assert before["to_stage"] == after["from_stage"]
            reached = max(
                (a["to_stage"] for a in entries if a["to_stage"] != "lost"),
                key=lambda stage: STAGE_RANK[stage],
                default="new",
            )
            assert deal["furthest_stage"] == reached
            # Dated between the deal's creation and today; a closed deal's last on its close date.
            assert all(deal["created_at"] < a["occurred_at"] for a in entries)
            assert all(a["occurred_at"].date() <= seed_day for a in entries)
            if deal["stage"] in ("won", "lost"):
                assert entries[-1]["occurred_at"].date() == deal["close_date"]


def test_the_recent_activity_matches_the_mockup(engine):
    """On the mockup's day the ten newest activities are the mockup's ten."""
    seeded(engine, date(2026, 11, 30))
    newest = sorted(
        rows(engine, db.activities), key=lambda a: (a["occurred_at"], a["id"]), reverse=True
    )[:10]
    expected = {a[1] for a in RECENT_ACTIVITIES} | {
        f"Moved from {f.title()} to {t.title()}" for _d, f, t, _days, _hhmm in RECENT_STAGE_CHANGES
    }
    assert {a["description"] for a in newest} == expected
    assert newest[0]["description"] == "Moved from Proposal to Negotiation"


def test_nothing_is_dated_after_the_moment_it_runs(engine):
    """Seeded at 3am, today's 9:12 and 8:40 entries move to just before 3am, in order."""
    db.create_schema(engine)
    now = datetime(2026, 11, 30, 3, 0)
    with engine.begin() as conn:
        seed(conn, date(2026, 11, 30), now)
    activities = rows(engine, db.activities)
    assert all(a["occurred_at"] <= now for a in activities)
    newest = sorted(activities, key=lambda a: (a["occurred_at"], a["id"]), reverse=True)[:3]
    assert [a["description"] for a in newest] == [
        "Moved from Proposal to Negotiation",
        "Talked through the rollout timeline. Grace wants to start in January.",
        "Moved from Negotiation to Won",
    ]
    assert newest[0]["occurred_at"] == datetime(2026, 11, 30, 2, 59)


def test_the_same_today_gives_the_same_data(tmp_path):
    first = db.make_engine(f"sqlite:///{tmp_path / 'one.db'}")
    second = db.make_engine(f"sqlite:///{tmp_path / 'two.db'}")
    seeded(first, date(2027, 3, 31))
    seeded(second, date(2027, 3, 31))
    for table in (db.organizations, db.contacts, db.deals, db.activities):
        assert rows(first, table) == rows(second, table)


def test_reseeding_replaces_everything(engine):
    seeded(engine, date(2026, 11, 30))
    with engine.begin() as conn:
        conn.execute(
            insert(db.organizations).values(name="Extra Ltd", created_at=NOON, updated_at=NOON)
        )
    assert count(engine, db.organizations) == 21

    with engine.begin() as conn:
        seed(conn, date(2026, 11, 30))
    assert count(engine, db.organizations) == 20
    assert count(engine, db.contacts) == 40
    assert count(engine, db.deals) == 60
    assert all(o["name"] != "Extra Ltd" for o in rows(engine, db.organizations))


def test_the_seed_command_restores_the_data(tmp_path):
    url = f"sqlite:///{tmp_path / 'command.db'}"
    engine = db.make_engine(url)
    db.create_schema(engine)  # an empty database

    result = subprocess.run(
        [sys.executable, "-m", "backend.seed"],
        cwd=REPO_ROOT,
        env={**os.environ, "DATABASE_URL": url},
        capture_output=True,
        text=True,
        timeout=60,
        check=False,  # so a failure shows the command's own error
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == (
        "Sample data restored: 20 organizations, 40 contacts, 60 deals, 80 activities."
    )
    assert count(engine, db.organizations) == 20
    assert count(engine, db.deals) == 60
    engine.dispose()
