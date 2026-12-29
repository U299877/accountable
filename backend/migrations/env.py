"""Alembic runs this. The app calls it from db.migrate, with its own connection."""

from alembic import context

from app.config import database_path
from app.db import make_engine
from app.tables import metadata


def run(connection) -> None:
    # The caller's transaction covers all of this, so a migration that fails leaves nothing behind.
    context.configure(
        connection=connection,
        target_metadata=metadata,
        render_as_batch=True,
    )
    with context.begin_transaction():
        context.run_migrations()


connection = context.config.attributes.get("connection")
if connection is not None:
    run(connection)
else:
    with make_engine(database_path()).begin() as connection:
        run(connection)
