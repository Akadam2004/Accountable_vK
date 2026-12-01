"""The database: tables, engine and the per-request connection (spec 3.2).

SQLAlchemy Core with no raw SQL. Dates use real `Date` and `DateTime` columns, which
SQLite stores as ISO text and Postgres as proper columns. The tables here describe the
database as the migrations in `backend/migrations/` leave it, which make and change it.
"""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    UniqueConstraint,
    create_engine,
    event,
    false,
)
from sqlalchemy.engine import URL, Connection, make_url

STAGE_KEYS = ("new", "qualified", "proposal", "negotiation", "won", "lost")
REACHABLE_KEYS = ("new", "qualified", "proposal", "negotiation", "won")
STATUS_KEYS = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")


def _one_of(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


def _history(table: str) -> list[Column]:
    """Who added a record and who last changed it (spec 2.1b, U7), and its version (C26)."""
    return [
        Column("created_by", Integer, ForeignKey("users.id", name=f"{table}_created_by")),
        Column("updated_by", Integer, ForeignKey("users.id", name=f"{table}_updated_by")),
        Column("version", Integer, nullable=False, server_default="1"),
    ]


metadata = MetaData()

# The people who have signed in (spec C17). No one is ever deleted from it.
users = Table(
    "users",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("auth_id", String(100), nullable=False),
    Column("email", String(300), nullable=False),
    Column("display_name", String(200)),
    UniqueConstraint("auth_id", name="users_auth_id"),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(300)),
    Column("industry", String(100)),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_history("organizations"),
    # For search (spec C20).
    Column("name_lower", String(200), nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(300)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String(20), nullable=False, server_default="lead"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_history("contacts"),
    Column("name_lower", String(200), nullable=False),
    CheckConstraint(_one_of("status", STATUS_KEYS), name="contacts_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False),
    Column("furthest_stage", String(20), nullable=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_history("deals"),
    Column("name_lower", String(200), nullable=False),
    CheckConstraint(_one_of("stage", STAGE_KEYS), name="deals_stage"),
    CheckConstraint(_one_of("furthest_stage", REACHABLE_KEYS), name="deals_furthest_stage"),
    CheckConstraint("value >= 0", name="deals_value"),
    CheckConstraint("probability >= 0 AND probability <= 100", name="deals_probability"),
    Index("deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default=false()),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="SET NULL")),
    # Stage changes only, for the timeline's arrow colour.
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_history("activities"),
    CheckConstraint(_one_of("type", ACTIVITY_TYPES), name="activities_type"),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activities_linked"),
    Index("activities_contact", "contact_id"),
    Index("activities_deal", "deal_id"),
    Index("activities_follow_up", "follow_up_date"),
)


# Supabase's session pooler takes a limited number of connections.
MAX_CONNECTIONS = 10


def is_sqlite(url: str | URL) -> bool:
    return make_url(url).drivername.startswith("sqlite")


def postgres_url(url: str) -> URL:
    """psycopg 3, whatever form the address is pasted in, with SSL unless it says otherwise.

    SQLAlchemy's default Postgres driver changed in 2.1, so it's named rather than assumed.
    """
    parsed = make_url(url).set(drivername="postgresql+psycopg")
    if "sslmode" not in parsed.query:
        parsed = parsed.update_query_dict({"sslmode": "require"})
    return parsed


def make_engine(url: str) -> Engine:
    if not is_sqlite(url):
        # Checked before use, so a connection dropped while Render's service slept is replaced.
        return create_engine(
            postgres_url(url), pool_size=MAX_CONNECTIONS, max_overflow=0, pool_pre_ping=True
        )

    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _foreign_keys_on(dbapi_connection, _record):
        # SQLite ignores foreign keys, and so ON DELETE SET NULL, unless this is on.
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request, committed before the response is sent."""
    with request.app.state.engine.begin() as conn:
        yield conn


Conn = Annotated[Connection, Depends(get_conn, scope="function")]
