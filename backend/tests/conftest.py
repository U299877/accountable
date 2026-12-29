from datetime import UTC, date, datetime, time

import pytest
from fastapi.testclient import TestClient

from app import clock
from app.config import DEFAULT_DATABASE, database_path
from app.db import make_engine, migrate
from app.main import app

TODAY = date(2027, 3, 10)


@pytest.fixture(autouse=True)
def test_database(tmp_path, monkeypatch):
    """Every test gets a database file of its own, never the real one."""
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    assert database_path() != DEFAULT_DATABASE
    return database_path()


@pytest.fixture
def client(engine):
    """The app, on a database that's already there and has no records. Today is TODAY."""
    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


@pytest.fixture
def set_today(monkeypatch):
    """Sets the clock to a time, noon unless given, on a date in this computer's time zone."""

    def set_to(day: date, at: time = time(12)) -> None:
        moment = datetime.combine(day, at).astimezone(UTC)
        monkeypatch.setattr(clock, "now", lambda: moment)

    return set_to


@pytest.fixture
def engine(test_database, set_today):
    """An empty database with its tables made by the migrations. Today is TODAY."""
    set_today(TODAY)
    engine = make_engine(test_database)
    with engine.begin() as connection:
        migrate(connection)
    yield engine
    engine.dispose()


@pytest.fixture
def connection(engine):
    with engine.begin() as connection:
        yield connection
