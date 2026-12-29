"""The connection to the SQLite database."""

from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, create_engine, event, false, inspect, update

from app.tables import deals

PROJECT_FILE = Path(__file__).resolve().parents[2] / "pyproject.toml"


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    # The one place raw SQL is allowed: SQLite's connection settings.
    @event.listens_for(engine, "connect")
    def set_up_connection(connection, _record):
        # SQLite ignores the foreign_keys setting inside a transaction.
        connection.autocommit = True
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA busy_timeout = 5000")
        cursor.close()
        # Everything between a begin and a commit is now one transaction, reads and table
        # changes included. Python's older default leaves those out.
        connection.autocommit = False

    return engine


def is_new(connection: Connection) -> bool:
    """Whether the database has no tables yet. One with tables but no records isn't new."""
    return not inspect(connection).has_table(deals.name)


def migrate(connection: Connection) -> None:
    """Brings the database's tables up to date, creating them if it's new."""
    config = Config(toml_file=PROJECT_FILE, attributes={"connection": connection})
    command.upgrade(config, "head")


@contextmanager
def changing(engine: Engine) -> Generator[Connection]:
    """A transaction for making changes: all of them are saved, or none are.

    It starts with an update that matches nothing, which makes SQLite take its write lock
    straight away. Otherwise two changes at once could both read, then block each other,
    and one would fail instead of waiting its turn.
    """
    with engine.begin() as connection:
        connection.execute(update(deals).where(false()).values(position=0))
        yield connection
