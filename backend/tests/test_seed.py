import shutil
from collections import Counter
from datetime import date, datetime, timedelta
from itertools import pairwise

import pytest
from sqlalchemy import func, insert, select

from backend import config, db
from backend import seed as seed_module
from backend.crm.dashboard import window_start
from backend.crm.stages import STAGE_RANK, STAGES, is_late
from backend.seed import seed
from backend.seed_data import RECENT_ACTIVITIES, RECENT_STAGE_CHANGES, TEAMMATES

# The mockup's day, and the month edges that could break a 12-month window.
SEED_DAYS = [
    date(2026, 11, 30),
    date(2027, 1, 1),
    date(2028, 2, 29),
    date(2027, 3, 1),
    date(2027, 3, 31),
]
NOON = datetime(2026, 11, 30, 12, 0)


RECORDS = (db.organizations, db.contacts, db.deals, db.activities)


def seeded(engine, today, with_teammates=False):
    with engine.begin() as conn:
        counts = seed(conn, today, with_teammates=with_teammates)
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


def test_the_same_today_gives_the_same_data(migrated_file, tmp_path):
    engines = []
    for name in ("one.db", "two.db"):
        shutil.copy(migrated_file, tmp_path / name)
        engines.append(db.make_engine(f"sqlite:///{tmp_path / name}"))
    first, second = engines
    seeded(first, date(2027, 3, 31), with_teammates=True)
    seeded(second, date(2027, 3, 31), with_teammates=True)
    for table in (db.users, *RECORDS):
        assert rows(first, table) == rows(second, table)


def test_reseeding_replaces_everything_users_included(engine):
    seeded(engine, date(2026, 11, 30), with_teammates=True)
    with engine.begin() as conn:
        conn.execute(
            insert(db.organizations).values(
                name="Extra Ltd", name_lower="extra ltd", created_at=NOON, updated_at=NOON
            )
        )
        conn.execute(insert(db.users).values(auth_id="someone-real", email="real@company.com"))
    assert count(engine, db.organizations) == 21

    with engine.begin() as conn:
        seed(conn, date(2026, 11, 30), with_teammates=True)
    assert count(engine, db.organizations) == 20
    assert count(engine, db.contacts) == 40
    assert count(engine, db.deals) == 60
    assert all(o["name"] != "Extra Ltd" for o in rows(engine, db.organizations))
    assert [u["email"] for u in rows(engine, db.users)] == [t.email for t in TEAMMATES]


class TestTheTeammates:
    """Spec C24 and 2.6."""

    def test_a_local_copy_has_four_made_up_teammates(self, engine):
        seeded(engine, date(2026, 11, 30), with_teammates=True)
        people = rows(engine, db.users)
        assert [p["display_name"] for p in people] == [
            "Alex Morgan",
            "Jordan Blake",
            "Maya Collins",
            "Theo Ward",
        ]
        assert all(p["email"].endswith("@example.com") for p in people)

    def test_each_added_and_last_changed_some_of_every_kind_of_record(self, engine):
        seeded(engine, date(2026, 11, 30), with_teammates=True)
        everyone = {p["id"] for p in rows(engine, db.users)}
        for table in RECORDS:
            records = rows(engine, table)
            assert {r["created_by"] for r in records} == everyone, table.name
            assert {r["updated_by"] for r in records} == everyone, table.name

    def test_some_records_have_been_changed_by_someone_else_since(self, engine):
        seeded(engine, date(2026, 11, 30), with_teammates=True)
        for table in (db.organizations, db.contacts, db.deals):
            changed = [r for r in rows(engine, table) if r["version"] > 1]
            assert changed, table.name
            assert all(r["updated_at"] > r["created_at"] for r in changed)
            assert any(r["updated_by"] != r["created_by"] for r in changed)

    def test_each_stage_change_was_made_by_one_of_them(self, engine):
        seeded(engine, date(2026, 11, 30), with_teammates=True)
        everyone = {p["id"] for p in rows(engine, db.users)}
        changes = [a for a in rows(engine, db.activities) if a["type"] == "stage_change"]
        assert {a["created_by"] for a in changes} == everyone

    def test_a_deal_was_last_changed_by_whoever_moved_it_last(self, engine):
        seeded(engine, date(2026, 11, 30), with_teammates=True)
        changes = [a for a in rows(engine, db.activities) if a["type"] == "stage_change"]
        for deal in rows(engine, db.deals):
            moves = sorted(
                (a for a in changes if a["deal_id"] == deal["id"]),
                key=lambda a: (a["occurred_at"], a["id"]),
            )
            if moves:
                assert deal["updated_by"] == moves[-1]["created_by"]
            assert deal["version"] == 1 + len(moves)

    def test_without_them_no_one_is_known(self, engine):
        seeded(engine, date(2026, 11, 30))
        assert count(engine, db.users) == 0
        for table in RECORDS:
            assert all(r["created_by"] is None for r in rows(engine, table)), table.name
            assert all(r["updated_by"] is None for r in rows(engine, table)), table.name


def test_every_name_has_its_lower_case_copy(engine):
    seeded(engine, date(2026, 11, 30))
    for table in (db.organizations, db.contacts, db.deals):
        assert all(r["name_lower"] == r["name"].lower() for r in rows(engine, table))


def test_the_seed_command_uses_the_local_file_even_with_database_url_set(
    tmp_path, monkeypatch, capsys
):
    """`npm run seed` never touches the database in DATABASE_URL, such as Supabase (spec N2).
    It brings the local file up to date first, then replaces everything in it."""
    local = tmp_path / "local.db"
    elsewhere = tmp_path / "elsewhere.db"
    monkeypatch.setattr(config, "local_database_url", lambda: f"sqlite:///{local}")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{elsewhere}")

    seed_module.main()

    assert capsys.readouterr().out.strip() == (
        "Sample data restored: 20 organizations, 40 contacts, 60 deals, 80 activities."
    )
    engine = db.make_engine(f"sqlite:///{local}")
    assert count(engine, db.organizations) == 20
    assert count(engine, db.users) == 4
    assert not elsewhere.exists()
    engine.dispose()
