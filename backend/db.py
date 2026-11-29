"""The database: tables, engine and the per-request connection.

SQLAlchemy Core with no raw SQL. Dates use real `Date` and `DateTime` columns, which
SQLite stores as ISO text and Postgres as proper columns. The SQLite-only settings
apply only to SQLite URLs, so moving to Postgres is a change of `DATABASE_URL`.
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
    create_engine,
    event,
    false,
    inspect,
)
from sqlalchemy.engine import Connection

STAGE_KEYS = ("new", "qualified", "proposal", "negotiation", "won", "lost")
REACHABLE_KEYS = ("new", "qualified", "proposal", "negotiation", "won")
STATUS_KEYS = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")


def _one_of(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


metadata = MetaData()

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
    CheckConstraint(_one_of("type", ACTIVITY_TYPES), name="activities_type"),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activities_linked"),
    Index("activities_contact", "contact_id"),
    Index("activities_deal", "deal_id"),
    Index("activities_follow_up", "follow_up_date"),
)


def is_sqlite(url: str) -> bool:
    return url.startswith("sqlite")


def make_engine(url: str) -> Engine:
    if not is_sqlite(url):
        return create_engine(url)

    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _foreign_keys_on(dbapi_connection, _record):
        # SQLite ignores foreign keys, and so ON DELETE SET NULL, unless this is on.
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()

    return engine


def is_new(engine: Engine) -> bool:
    """A database is new when the `deals` table doesn't exist yet."""
    return not inspect(engine).has_table("deals")


def create_schema(engine: Engine) -> None:
    """The one place tables are created. Migrations will replace it later."""
    metadata.create_all(engine)


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request, committed before the response is sent."""
    with request.app.state.engine.begin() as conn:
        yield conn


Conn = Annotated[Connection, Depends(get_conn, scope="function")]
