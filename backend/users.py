"""The people who sign in (spec C17, U5, U6): their row in `users`, their name and initials."""

import re
from collections.abc import Mapping
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.engine import Connection

from backend import db


@dataclass(frozen=True)
class Teammate:
    """A made-up person in the sample data (spec C24), with a Supabase-style id."""

    auth_id: str
    email: str
    name: str


# The sample data's teammate who `npm run dev`, the end-to-end tests and ui-check sign in as.
STAND_IN = Teammate(
    "6f1c2a54-3b8e-4d71-9a26-0c5e8b7d4f13", "alex.morgan@example.com", "Alex Morgan"
)


@dataclass(frozen=True)
class User:
    """A signed-in person, as the `users` table has them."""

    id: int
    email: str
    display_name: str | None

    @property
    def name(self) -> str:
        return person_name(self.display_name, self.email)

    @property
    def initials(self) -> str:
        return initials(self.display_name, self.email)


def display_name_from(metadata: object) -> str | None:
    """The name in a Supabase user's metadata: `display_name`, then `full_name`, then `name`."""
    if not isinstance(metadata, Mapping):
        return None
    for key in ("display_name", "full_name", "name"):
        value = metadata.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def person_name(display_name: str | None, email: str) -> str:
    """The display name, or the email when there's none (spec U5)."""
    return display_name or email


def initials(display_name: str | None, email: str) -> str:
    """The first letters of the name's first and last words, or of the email's part before the
    @, split at dots, dashes and underscores: "AM" for Alex Morgan or alex.morgan@… (spec U5)."""
    if display_name:
        words = display_name.split()
    else:
        words = [word for word in re.split(r"[._-]+", email.split("@")[0]) if word]
    if not words:
        return ""
    first, last = words[0], words[-1]
    return (first[0] + last[0] if len(words) > 1 else first[0]).upper()


def remember(conn: Connection, claims: Mapping) -> User:
    """The person a sign-in names, added on their first sign-in and kept up to date from later
    ones (spec C17, U6). Their row is written only when their email or name has changed."""
    auth_id = claims["sub"]
    email = claims.get("email") or ""
    display_name = display_name_from(claims.get("user_metadata"))
    row = conn.execute(select(db.users).where(db.users.c.auth_id == auth_id)).first()
    if row is not None and (row.email, row.display_name) == (email, display_name):
        return User(row.id, email, display_name)
    return User(save(conn, auth_id, email, display_name), email, display_name)


def save(conn: Connection, auth_id: str, email: str, display_name: str | None) -> int:
    """Adds or updates the person's row in one statement, so two first requests at once,
    each finding no row, still leave one. Returns its id."""
    insert = postgresql.insert if conn.dialect.name == "postgresql" else sqlite.insert
    statement = insert(db.users).values(auth_id=auth_id, email=email, display_name=display_name)
    statement = statement.on_conflict_do_update(
        index_elements=[db.users.c.auth_id],
        set_={"email": statement.excluded.email, "display_name": statement.excluded.display_name},
    ).returning(db.users.c.id)
    return conn.execute(statement).scalar_one()
