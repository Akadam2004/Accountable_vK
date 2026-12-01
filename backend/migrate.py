"""Migrations (spec C25, 3.2): Alembic, configured in code, with no `alembic.ini`.

`upgrade(conn)` brings the database it's given up to the latest migration, on SQLite and
Postgres alike. Run it inside `transaction(engine)`, so that a start that fails part way,
such as while adding the sample data, leaves the database as it found it.
"""

import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path
from typing import cast

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect
from sqlalchemy.engine import Connection

MIGRATIONS = Path(__file__).resolve().parent / "migrations"
# The tables as they were before sign-in, which a database made before migrations already has.
BEFORE_SIGN_IN = "0001"


def config(conn: Connection | None = None) -> Config:
    """Alembic's settings. The migrations run on `conn`, or write SQL when there's none."""
    alembic_config = Config()
    alembic_config.set_main_option("script_location", str(MIGRATIONS))
    alembic_config.attributes["connection"] = conn
    return alembic_config


def upgrade(conn: Connection) -> bool:
    """Migrates to the latest migration. True when the database had no tables, so it's new.

    A database made before migrations has the tables but no record of migrations, so it's
    marked as having run the first one, then brought up to date with its records kept.
    """
    tables = set(inspect(conn).get_table_names())
    if tables and "alembic_version" not in tables:
        command.stamp(config(conn), BEFORE_SIGN_IN)
    command.upgrade(config(conn), "head")
    return not tables


@contextmanager
def transaction(engine: Engine) -> Generator[Connection]:
    """One transaction for the migrations and whatever follows them.

    Postgres changes tables inside a transaction as it is. SQLite needs two things set
    before the transaction starts: its Python driver would otherwise commit each table
    change straight away, and its foreign keys are switched off, because a migration that
    rebuilds a table drops the old one, and with them on that would clear every link to it.
    """
    with engine.connect() as conn:
        if conn.dialect.name != "sqlite":
            with conn.begin():
                yield conn
            return
        driver = cast(sqlite3.Connection, conn.connection.dbapi_connection)
        usual_isolation = driver.isolation_level
        driver.isolation_level = None
        driver.execute("PRAGMA foreign_keys = OFF")
        try:
            with conn.begin():
                driver.execute("BEGIN")
                yield conn
        finally:
            driver.execute("PRAGMA foreign_keys = ON")
            driver.isolation_level = usual_isolation
