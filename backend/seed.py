"""Restore the sample data: `python -m backend.seed` (or `npm run seed`).

`seed(conn, today)` deletes every row, users included, and inserts the sample data from
`seed_data.py`, building every date from `today`, so follow-ups and late deals never go
stale:

- Won and lost close dates keep their months-ago and day of the month, so each of the
  12 months keeps its won and lost deals. A day past the end of a short month becomes
  its last day, and a day after today in the current month becomes today.
- Open close dates, activities and follow-ups keep their offset in days from the
  mockup's day, 30 November 2026.
- Deals are created inside the last 12 months, and each gets the stage-change entries
  that match its history, with a `furthest_stage` that agrees with them.

With the teammates (spec C24), as in a local copy, the four made-up teammates take turns
as who added each record, who last changed it and who made each stage change. Without
them, as in the shared copy on Supabase, no one is known (2.1b).

The same `today` always gives the same data.
"""

import calendar
from datetime import date, datetime, time, timedelta
from itertools import pairwise

from sqlalchemy import delete, insert
from sqlalchemy.engine import Connection

from backend import clock, config, db, migrate
from backend.crm import activities, stages
from backend.crm.dashboard import window_start
from backend.crm.fields import search_name
from backend.seed_data import (
    CONTACTS,
    LOST_DEALS,
    MOCKUP_TODAY,
    MORE_ACTIVITIES,
    OPEN_CREATED_DAYS_AGO,
    OPEN_DEALS,
    OPEN_FOLLOW_UPS,
    ORGANIZATIONS,
    RECENT_ACTIVITIES,
    RECENT_STAGE_CHANGES,
    TEAMMATES,
    WON_DEALS,
)

NO_ORG_EMAILS = {
    "Elena Vasquez": "elena@vasquezconsulting.com",
    "Marcus Webb": "marcus@webbprojects.com",
    "Yuki Sato": "yuki.sato@satoadvisory.com",
    "Rosa Lindqvist": "rosa@lindqvist.io",
}


def add_months(year: int, month: int, months: int) -> tuple[int, int]:
    index = year * 12 + (month - 1) + months
    return index // 12, index % 12 + 1


def shift_days(mockup_date: date, today: date) -> date:
    """Keep the offset in days from the mockup's day."""
    return today + (mockup_date - MOCKUP_TODAY)


def shift_months(mockup_date: date, today: date) -> date:
    """Keep the months-ago and the day of the month."""
    months_ago = (
        (MOCKUP_TODAY.year - mockup_date.year) * 12 + MOCKUP_TODAY.month - mockup_date.month
    )
    year, month = add_months(today.year, today.month, -months_ago)
    day = min(mockup_date.day, calendar.monthrange(year, month)[1])
    return min(date(year, month, day), today)


def at(day: date, hhmm: str) -> datetime:
    hours, minutes = hhmm.split(":")
    return datetime.combine(day, time(int(hours), int(minutes)))


def spread(start: datetime, last: datetime, count: int) -> list[datetime]:
    """`count` moments after `start`, the final one at `last`.

    The earlier ones are spaced evenly by day, mid-morning, and always fall on a day
    before `last` (or on the same day as `start`, after it, when both are one day).
    """
    days = (last.date() - start.date()).days
    earlier = [
        datetime.combine(start.date() + timedelta(days=days * j // count), time(10))
        + timedelta(minutes=30 * j)
        for j in range(1, count)
    ]
    return earlier + [last]


def keep_in_the_past(moments: list[datetime], now: datetime) -> list[datetime]:
    """Moments after `now` move to just before it, a minute apart, in the same order.

    The sample data has entries at set times today, such as 9:12, so a seed run at 8:00
    would otherwise list them above whatever happens next.
    """
    late = sorted((moment, i) for i, moment in enumerate(moments) if moment > now)
    result = list(moments)
    midnight = datetime.combine(now.date(), time())
    for rank, (_moment, i) in enumerate(reversed(late)):
        result[i] = max(now - timedelta(minutes=rank + 1), midnight)
    return result


class Team:
    """Who added and changed the sample records: the teammates in turn, or no one."""

    def __init__(self, ids: list[int]):
        self.ids = ids

    def member(self, turn: int) -> int | None:
        return self.ids[turn % len(self.ids)] if self.ids else None

    def stamps(self, turn: int, created: datetime, changed: datetime | None = None) -> dict:
        """Added at `created` by the teammate whose turn it is, and, when it has `changed`
        since, last changed then by the next one."""
        added_by = self.member(turn)
        if changed is None:
            return {
                "created_at": created,
                "updated_at": created,
                "created_by": added_by,
                "updated_by": added_by,
                "version": 1,
            }
        return {
            "created_at": created,
            "updated_at": changed,
            "created_by": added_by,
            "updated_by": self.member(turn + 1),
            "version": 2,
        }


def _add_teammates(conn: Connection) -> Team:
    ids = [
        conn.execute(
            insert(db.users)
            .values(auth_id=person.auth_id, email=person.email, display_name=person.name)
            .returning(db.users.c.id)
        ).scalar_one()
        for person in TEAMMATES
    ]
    return Team(ids)


def history(stage: str, furthest_stage: str) -> list[tuple[str, str]]:
    """The stage changes a deal went through to get where it is."""
    path = list(stages.STAGES[: stages.STAGE_RANK[furthest_stage] + 1])
    if stage == "lost":
        path.append("lost")
    return list(pairwise(path))


def _add_organizations(conn: Connection, today: date, team: Team) -> dict[str, int]:
    """Created 13 to 15 months ago, and every third one changed in the last few weeks.
    Returns their ids by name."""
    ids = {}
    for i, (name, industry, website, notes) in enumerate(ORGANIZATIONS):
        created = at(today - timedelta(days=450 - i * 3), "09:30")
        changed = at(today - timedelta(days=2 + i), "11:00") if i % 3 == 1 else None
        ids[name] = conn.execute(
            insert(db.organizations)
            .values(
                name=name,
                name_lower=search_name(name),
                industry=industry,
                website=website,
                notes=notes,
                **team.stamps(i, created, changed),
            )
            .returning(db.organizations.c.id)
        ).scalar_one()
    return ids


def _add_contacts(
    conn: Connection, today: date, org_ids: dict[str, int], team: Team
) -> dict[str, int]:
    """Created 13 to 15 months ago, emailed at their organization's website, and every third
    one changed in the last few weeks. Returns their ids by name."""
    sites = {name: website for name, _industry, website, _notes in ORGANIZATIONS}
    ids = {}
    for i, (name, org, job_title, status, phone) in enumerate(CONTACTS):
        email = f"{name.lower().replace(' ', '.')}@{sites[org]}" if org else NO_ORG_EMAILS[name]
        created = at(today - timedelta(days=440 - i * 4), "10:00")
        changed = at(today - timedelta(days=1 + i % 25), "14:30") if i % 3 == 2 else None
        ids[name] = conn.execute(
            insert(db.contacts)
            .values(
                name=name,
                name_lower=search_name(name),
                email=email,
                phone=phone,
                job_title=job_title,
                status=status,
                organization_id=org_ids[org] if org else None,
                **team.stamps(i, created, changed),
            )
            .returning(db.contacts.c.id)
        ).scalar_one()
    return ids


def _activity_rows(
    today: date,
    contact_ids: dict[str, int],
    deal_ids: dict[str, int],
    deal_close: dict[str, date | None],
    deal_created: dict[str, date],
    team: Team,
) -> list[dict]:
    """The notes, calls and emails."""
    rows: list[dict] = []

    def add_activity(kind, description, contact, deal, occurred, follow_up=None, done=False):
        rows.append(
            {
                "type": kind,
                "description": description,
                "occurred_at": occurred,
                "follow_up_date": follow_up,
                "done": done,
                "contact_id": contact_ids[contact] if contact else None,
                "deal_id": deal_ids[deal] if deal else None,
                "from_stage": None,
                "to_stage": None,
                **team.stamps(len(rows), occurred),
            }
        )

    for kind, description, contact, deal, days, hhmm in RECENT_ACTIVITIES:
        add_activity(kind, description, contact, deal, at(today - timedelta(days=days), hhmm))

    for i, (kind, description, contact, deal, logged, follow_up) in enumerate(OPEN_FOLLOW_UPS):
        occurred = at(today - timedelta(days=logged), f"{9 + i % 8:02d}:{(i * 13) % 60:02d}")
        add_activity(kind, description, contact, deal, occurred, today + timedelta(days=follow_up))

    for i, (kind, description, contact, deal, days, follow_up) in enumerate(MORE_ACTIVITIES):
        anchor = deal_close.get(deal) or today if deal else today
        day = anchor - timedelta(days=days)
        if deal:
            day = max(day, deal_created[deal])
        minutes = 9 * 60 + (i * 53) % 480
        occurred = datetime.combine(day, time(minutes // 60, minutes % 60))
        add_activity(
            kind,
            description,
            contact,
            deal,
            occurred,
            day + timedelta(days=follow_up) if follow_up is not None else None,
            done=follow_up is not None,
        )
    return rows


def seed(
    conn: Connection, today: date, now: datetime | None = None, *, with_teammates: bool = False
) -> dict[str, int]:
    """Replace every row, users included, with the sample data, dated from `today`. With
    `now`, nothing is dated after it. With the teammates, they added and changed the records
    (spec C24)."""
    for table in (db.activities, db.deals, db.contacts, db.organizations, db.users):
        conn.execute(delete(table))

    team = _add_teammates(conn) if with_teammates else Team([])
    start = window_start(today)
    recent_changes = {name: (days, hhmm) for name, _f, _t, days, hhmm in RECENT_STAGE_CHANGES}
    org_ids = _add_organizations(conn, today, team)
    contact_ids = _add_contacts(conn, today, org_ids, team)

    # Deals and their stage changes.
    deal_ids: dict[str, int] = {}
    deal_close: dict[str, date | None] = {}
    deal_created: dict[str, date] = {}
    stage_changes: list[tuple] = []
    positions: dict[str, int] = {}

    def add_deal(name, org, contact, stage, value, close_date, furthest_stage, created, end):
        position = positions.get(stage, 0)
        positions[stage] = position + 1
        changes = history(stage, furthest_stage)
        last = end
        if name in recent_changes:
            days, hhmm = recent_changes[name]
            last = at(close_date if days is None else today - timedelta(days=days), hhmm)
        moments = spread(created, last, len(changes)) if changes else []
        turn = len(deal_ids)
        # Each stage change by the next teammate in turn, and the deal last changed by the
        # last of them.
        movers = [team.member(turn + j + 1) for j in range(len(changes))]
        deal_id = conn.execute(
            insert(db.deals)
            .values(
                name=name,
                name_lower=search_name(name),
                organization_id=org_ids[org],
                contact_id=contact_ids[contact],
                stage=stage,
                value=value,
                probability=stages.DEFAULT_PROBABILITY[stage],
                close_date=close_date,
                position=position,
                furthest_stage=furthest_stage,
                created_at=created,
                updated_at=moments[-1] if moments else created,
                created_by=team.member(turn),
                updated_by=movers[-1] if movers else team.member(turn),
                version=1 + len(changes),
            )
            .returning(db.deals.c.id)
        ).scalar_one()
        deal_ids[name] = deal_id
        deal_close[name] = close_date if stage in stages.CLOSED_STAGES else None
        deal_created[name] = created.date()
        for (from_stage, to_stage), moment, mover in zip(changes, moments, movers):
            stage_changes.append((deal_id, from_stage, to_stage, moment, mover))

    # Open deals: their history ends at least a week ago, apart from the mockup's recent moves.
    history_end = at(today - timedelta(days=8), "12:00")
    for name, org, contact, stage, value, close in OPEN_DEALS:
        created = at(today - timedelta(days=OPEN_CREATED_DAYS_AGO[name]), "09:00")
        add_deal(
            name,
            org,
            contact,
            stage,
            value,
            shift_days(date.fromisoformat(close), today),
            stage,
            created,
            max(history_end, created + timedelta(hours=1)),
        )

    # Won and lost deals: created up to a few months before they closed, inside the window.
    closed = [(*d[:4], d[4], "won", "won") for d in WON_DEALS] + [
        (*d[:4], d[4], "lost", d[5]) for d in LOST_DEALS
    ]
    for i, (name, org, contact, value, close, stage, furthest_stage) in enumerate(closed):
        close_date = shift_months(date.fromisoformat(close), today)
        created_date = max(start, close_date - timedelta(days=21 + (i * 17) % 75))
        created = at(created_date, "09:00")
        hhmm = recent_changes[name][1] if name in recent_changes else "15:00"
        add_deal(
            name,
            org,
            contact,
            stage,
            value,
            close_date,
            furthest_stage,
            created,
            max(at(close_date, hhmm), created + timedelta(hours=1)),
        )

    rows = _activity_rows(today, contact_ids, deal_ids, deal_close, deal_created, team)

    if now is not None:
        moments = keep_in_the_past(
            [c[3] for c in stage_changes] + [r["occurred_at"] for r in rows], now
        )
        stage_changes = [(*c[:3], m, c[4]) for c, m in zip(stage_changes, moments)]
        for row, moment in zip(rows, moments[len(stage_changes) :]):
            row["occurred_at"] = row["created_at"] = row["updated_at"] = moment

    for deal_id, from_stage, to_stage, moment, mover in stage_changes:
        activities.add_stage_change(conn, deal_id, from_stage, to_stage, at=moment, by=mover)
    conn.execute(insert(db.activities), rows)

    return {
        "organizations": len(ORGANIZATIONS),
        "contacts": len(CONTACTS),
        "deals": len(OPEN_DEALS) + len(WON_DEALS) + len(LOST_DEALS),
        "activities": len(rows),
    }


def main() -> None:
    """Always the local SQLite file, never `DATABASE_URL`, so it can't touch Supabase (spec N2).
    The file is brought up to date first."""
    engine = db.make_engine(config.local_database_url())
    with migrate.transaction(engine) as conn:
        migrate.upgrade(conn)
        counts = seed(conn, clock.today(), clock.now(), with_teammates=True)
    engine.dispose()
    print(
        f"Sample data restored: {counts['organizations']} organizations, {counts['contacts']} contacts, "
        f"{counts['deals']} deals, {counts['activities']} activities."
    )


if __name__ == "__main__":
    main()
