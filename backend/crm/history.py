"""What the four records share about their history (spec 2.1b, 2.1h, U7, C26): who added
each one and who last changed it, and the version that stops a save overwriting someone
else's.

The person always comes from the sign-in (`sign_in.CurrentUser`), never from the request.
"""

from dataclasses import dataclass

from fastapi import HTTPException
from sqlalchemy import Select, Table, func, select
from sqlalchemy.engine import Connection

from backend import clock, db
from backend.users import User


@dataclass(frozen=True)
class Kind:
    """One kind of record, as its messages name it."""

    table: Table
    name: str  # "deal", as in "Jordan Blake changed this deal after you opened it."
    not_found: str


def with_people(query: Select, table: Table) -> Select:
    """`query` with `created_by_name` and `updated_by_name`: each person's display name, or
    their email when they have none (spec U5), or nothing when no one is known."""
    added, changed = db.users.alias("added_by"), db.users.alias("changed_by")
    return (
        query.add_columns(
            func.coalesce(added.c.display_name, added.c.email).label("created_by_name"),
            func.coalesce(changed.c.display_name, changed.c.email).label("updated_by_name"),
        )
        .outerjoin(added, added.c.id == table.c.created_by)
        .outerjoin(changed, changed.c.id == table.c.updated_by)
    )


def added(user: User) -> dict:
    """The fields for a new record: added and last changed by `user`, now, at version 1."""
    now = clock.now()
    return {
        "created_at": now,
        "updated_at": now,
        "created_by": user.id,
        "updated_by": user.id,
        "version": 1,
    }


def changed(table: Table, user: User) -> dict:
    """The fields for a change: last changed by `user`, now, and the next version."""
    return {"updated_at": clock.now(), "updated_by": user.id, "version": table.c.version + 1}


def check_version(conn: Connection, kind: Kind, record_id: int, version: int) -> None:
    """Refuses an edit or a delete made from `version` if someone has changed the record
    since (409, saying who) or deleted it (404). On Postgres the record stays locked until
    the transaction ends, so no other save can come between this check and the change."""
    table = kind.table
    row = conn.execute(
        with_people(select(table.c.version), table)
        .where(table.c.id == record_id)
        .with_for_update(of=table)
    ).first()
    if row is None:
        raise HTTPException(404, kind.not_found)
    if row.version != version:
        who = row.updated_by_name or "Someone else"
        raise HTTPException(
            409,
            f"{who} changed this {kind.name} after you opened it. "
            "Reload to see their changes, then make yours again.",
        )
