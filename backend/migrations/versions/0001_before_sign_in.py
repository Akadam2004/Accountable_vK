"""The four tables as they were before sign-in.

A database made before migrations already has them, so it's marked as having run this one
(`backend/migrate.py`). On Postgres each table, and Alembic's own `alembic_version`, is
closed to Supabase's Data API (spec C22, N16).

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _one_of(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


def _close_to_data_api(table: str) -> None:
    """No privileges for Supabase's `anon` and `authenticated`, and row-level security on with
    no policies, so only the API, connecting as the tables' owner, can reach the table."""
    if op.get_context().dialect.name != "postgresql":
        return
    op.execute(f"REVOKE ALL ON TABLE {table} FROM anon, authenticated")
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("website", sa.String(300)),
        sa.Column("industry", sa.String(100)),
        sa.Column("notes", sa.Text),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(300)),
        sa.Column("phone", sa.String(50)),
        sa.Column("job_title", sa.String(200)),
        sa.Column(
            "organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        sa.Column("status", sa.String(20), nullable=False, server_default="lead"),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(
            _one_of("status", ("lead", "qualified", "customer")), name="contacts_status"
        ),
    )
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column(
            "organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date),
        sa.Column("position", sa.Integer, nullable=False),
        sa.Column("furthest_stage", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(
            _one_of("stage", ("new", "qualified", "proposal", "negotiation", "won", "lost")),
            name="deals_stage",
        ),
        sa.CheckConstraint(
            _one_of("furthest_stage", ("new", "qualified", "proposal", "negotiation", "won")),
            name="deals_furthest_stage",
        ),
        sa.CheckConstraint("value >= 0", name="deals_value"),
        sa.CheckConstraint("probability >= 0 AND probability <= 100", name="deals_probability"),
    )
    op.create_index("deals_stage_position", "deals", ["stage", "position"])
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="SET NULL")),
        sa.Column("from_stage", sa.String(20)),
        sa.Column("to_stage", sa.String(20)),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(
            _one_of("type", ("note", "call", "email", "stage_change")), name="activities_type"
        ),
        sa.CheckConstraint(
            "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activities_linked"
        ),
    )
    op.create_index("activities_contact", "activities", ["contact_id"])
    op.create_index("activities_deal", "activities", ["deal_id"])
    op.create_index("activities_follow_up", "activities", ["follow_up_date"])

    for table in ("alembic_version", "organizations", "contacts", "deals", "activities"):
        _close_to_data_api(table)
