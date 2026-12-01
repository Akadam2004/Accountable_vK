"""Sign-in and a shared team: the `users` table, and on every record who added it and who
last changed it, and its version (spec C17, 2.1b, C26). Organizations, contacts and deals
also get their name in lower case, for search (C20).

Records already there keep their data, with version 1 and no one as who added or changed
them. Their lower-case names are made with Python's `str.lower`, as the API makes them, so
accented letters match.

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa
from alembic import context, op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

NAMED = ("organizations", "contacts", "deals")
RECORDS = (*NAMED, "activities")


def _close_to_data_api(table: str) -> None:
    """No privileges for Supabase's `anon` and `authenticated`, and row-level security on with
    no policies, so only the API, connecting as the tables' owner, can reach the table."""
    if op.get_context().dialect.name != "postgresql":
        return
    op.execute(f"REVOKE ALL ON TABLE {table} FROM anon, authenticated")
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def _fill_lower_names(table_name: str) -> None:
    table = sa.table(table_name, sa.column("id"), sa.column("name"), sa.column("name_lower"))
    bind = op.get_bind()
    for record_id, name in bind.execute(sa.select(table.c.id, table.c.name)).all():
        bind.execute(
            sa.update(table).where(table.c.id == record_id).values(name_lower=name.lower())
        )


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("auth_id", sa.String(100), nullable=False),
        sa.Column("email", sa.String(300), nullable=False),
        sa.Column("display_name", sa.String(200)),
        sa.UniqueConstraint("auth_id", name="users_auth_id"),
    )
    _close_to_data_api("users")

    for table in RECORDS:
        with op.batch_alter_table(table) as batch:
            for column in ("created_by", "updated_by"):
                # Named, since SQLite's batch mode can only add a named constraint.
                users_id = sa.ForeignKey("users.id", name=f"{table}_{column}")
                batch.add_column(sa.Column(column, sa.Integer, users_id))
            batch.add_column(sa.Column("version", sa.Integer, nullable=False, server_default="1"))
            if table in NAMED:
                batch.add_column(sa.Column("name_lower", sa.String(200)))

    for table in NAMED:
        # Offline mode only writes SQL for the tests to read, so there are no names to fill.
        if not context.is_offline_mode():
            _fill_lower_names(table)
        with op.batch_alter_table(table) as batch:
            batch.alter_column("name_lower", existing_type=sa.String(200), nullable=False)
