"""Alembic's environment, set up by `backend/migrate.py` rather than an `alembic.ini`.

With a connection, the migrations run on it, inside the transaction it's already in.
Without one, Alembic's offline mode writes the Postgres SQL instead, which the tests read.
"""

from alembic import context

from backend import db

connection = context.config.attributes.get("connection")

if connection is None:
    context.configure(
        dialect_name="postgresql",
        target_metadata=db.metadata,
        literal_binds=True,
    )
else:
    # Batch mode lets SQLite make changes it can't make in place, by rebuilding the table.
    context.configure(connection=connection, target_metadata=db.metadata, render_as_batch=True)

with context.begin_transaction():
    context.run_migrations()
