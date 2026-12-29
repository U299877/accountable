"""S2 to S4: the sample data, and the commands that replace or remove everything."""

from collections import Counter
from datetime import date, time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select

from app import clock, seed
from app.db import changing, make_engine
from app.main import app
from app.queries import records
from app.tables import activities, contacts, deals, metadata, organizations
from tests.conftest import TODAY
from tests.helpers import new_deal, new_organization


def start_app():
    with TestClient(app, base_url="http://localhost") as client:
        return len(client.get("/api/organizations").json())


def everything(engine):
    with engine.connect() as connection:
        return {
            name: [tuple(row) for row in connection.execute(select(table))]
            for name, table in metadata.tables.items()
        }


@pytest.fixture
def new_engine(test_database, set_today):
    """A database file with nothing in it, not even tables."""
    set_today(TODAY)
    engine = make_engine(test_database)
    yield engine
    engine.dispose()


@pytest.fixture
def answer(monkeypatch):
    """Sets the reply to the question, and returns the questions asked."""
    asked = []

    def set_to(reply):
        def ask(question):
            asked.append(question)
            if reply is None:
                raise EOFError
            return reply

        monkeypatch.setattr("builtins.input", ask)
        return asked

    return set_to


def test_a_new_database_is_filled_once(new_engine):
    assert start_app() == 25
    first = everything(new_engine)
    assert start_app() == 25
    assert everything(new_engine) == first


def test_an_empty_file_counts_as_new(test_database, new_engine):
    test_database.touch()
    assert start_app() == 25


def test_an_existing_empty_database_is_left_alone(engine):
    assert start_app() == 0


def test_a_failed_first_fill_leaves_the_database_new(new_engine, monkeypatch):
    with monkeypatch.context() as broken:
        broken.setattr(seed._SampleData, "_add_activities", lambda _self: 1 / 0)
        with pytest.raises(ZeroDivisionError):
            seed.prepare(new_engine)
    assert inspect(new_engine).get_table_names() == []
    seed.prepare(new_engine)
    assert len(everything(new_engine)["organizations"]) == 25


@pytest.mark.parametrize("reply", ["no", "", "n", "yess", None])
@pytest.mark.parametrize("options", [[], ["--empty"]])
def test_anything_but_yes_changes_nothing(engine, answer, capsys, reply, options):
    with changing(engine) as connection:
        new_organization(connection)
        new_deal(connection)
        new_deal(connection)
    before = everything(engine)
    asked = answer(reply)
    seed.main(options)
    assert len(asked) == 1
    assert everything(engine) == before
    printed = capsys.readouterr().out
    assert "1 organization, 0 contacts, 2 deals and 0 activities" in printed
    assert "Nothing was changed." in printed


def test_saying_no_leaves_a_new_database_new(new_engine, answer):
    answer("no")
    seed.main(["--empty"])
    assert start_app() == 25


@pytest.mark.parametrize("reply", ["yes", " YES ", "y"])
def test_yes_replaces_everything_with_sample_data(engine, answer, reply):
    with changing(engine) as connection:
        new_organization(connection, "Mine")
    answer(reply)
    assert seed.main([]) == 0
    names = [row[1] for row in everything(engine)["organizations"]]
    assert len(names) == 25
    assert "Mine" not in names


def test_start_empty_stays_empty_after_a_restart(new_engine, answer):
    seed.prepare(new_engine)
    asked = answer("no")
    assert seed.main(["--empty", "--yes"]) == 0
    assert asked == []
    assert not any(everything(new_engine).values())
    assert start_app() == 0


def test_start_empty_works_on_a_new_database(new_engine):
    seed.main(["--empty", "--yes"])
    assert start_app() == 0


def test_a_failed_reset_changes_nothing(engine, monkeypatch):
    with changing(engine) as connection:
        new_organization(connection)
    before = everything(engine)
    monkeypatch.setattr(seed._SampleData, "_add_activities", lambda _self: 1 / 0)
    with pytest.raises(ZeroDivisionError):
        seed.main(["--yes"])
    assert everything(engine) == before


def test_a_reset_works_while_the_app_is_running(client):
    client.post("/api/organizations", json={"name": "Mine"})
    seed.main(["--yes"])
    assert len(client.get("/api/organizations").json()) == 25
    seed.main(["--empty", "--yes"])
    assert client.get("/api/organizations").json() == []
    assert client.post("/api/organizations", json={"name": "New"}).status_code == 201


def test_a_locked_database_is_explained(engine, monkeypatch, capsys):
    original = seed.make_engine

    def impatient(path):
        quick = original(path)
        with quick.connect() as connection:
            driver = connection.connection.driver_connection
            assert driver is not None
            driver.autocommit = True
            driver.execute("PRAGMA busy_timeout = 10")
            driver.autocommit = False
        return quick

    monkeypatch.setattr(seed, "make_engine", impatient)
    with changing(engine) as connection:
        new_organization(connection)
        assert seed.main(["--yes"]) == 1
    assert "nothing was changed" in capsys.readouterr().out
    assert len(everything(engine)["organizations"]) == 1


# Ordinary days, and the ends of months and years
DAYS = [
    TODAY,
    date(2027, 12, 31),
    date(2028, 1, 1),
    date(2028, 2, 29),
    date(2027, 5, 1),
]


@pytest.mark.parametrize("day", DAYS, ids=str)
@pytest.mark.parametrize("at", [time(0, 5), time(12)], ids=str)
def test_the_sample_data_suits_any_day(test_database, set_today, day, at):
    set_today(day, at)
    engine = make_engine(test_database)
    seed.prepare(engine)
    with engine.connect() as connection:
        industries = connection.scalars(
            select(organizations.c.industry).distinct()
        ).all()
        assert len(industries) >= 6
        logged = activities.c.type != "stage_change"
        assert records.count(connection, activities, logged) == 200
        assert (
            records.count(
                connection, activities, activities.c.occurred_at > clock.now()
            )
            == 0
        )
        assert records.count(connection, contacts) == 60
        statuses = set(connection.scalars(select(contacts.c.status)))
        assert statuses == {"lead", "qualified", "customer"}
        stages = Counter(connection.scalars(select(deals.c.stage)))
        assert (sum(stages.values()), len(stages)) == (70, 6)
        texts = connection.execute(
            select(deals.c.contact_id, activities.c.description)
            .join(deals)
            .where(logged)
        ).all()
        assert len(texts) == len(set(texts))
    engine.dispose()

    with TestClient(app, base_url="http://localhost") as client:
        dashboard = client.get("/api/dashboard").json()
        listed = client.get("/api/deals").json()
        people = {person["id"]: person for person in client.get("/api/contacts").json()}
        assert all(month["count"] for month in dashboard["won_by_month"])
        states = {entry["follow_up_state"] for entry in dashboard["follow_ups"]}
        assert states == {"overdue", "due_today", "upcoming"}
        assert 3 <= sum(deal["late"] for deal in listed) <= 8
        for deal in listed:
            person = people[deal["contact_id"]]
            assert person["organization_id"] == deal["organization_id"]
            if deal["stage"] == "won":
                assert person["status"] == "customer"
            if deal["stage"] in ("won", "lost"):
                assert deal["close_date"] <= str(day)


def test_the_sample_data_is_the_same_each_time(new_engine, tmp_path):
    seed.prepare(new_engine)
    other = make_engine(tmp_path / "other.db")
    seed.prepare(other)
    assert everything(new_engine) == everything(other)
    other.dispose()


def test_the_sample_datas_history_matches_each_deal(new_engine):
    seed.prepare(new_engine)
    with TestClient(app, base_url="http://localhost") as client:
        for deal in client.get("/api/deals").json():
            moves = [
                entry
                for entry in reversed(
                    client.get(f"/api/deals/{deal['id']}/timeline").json()
                )
                if entry["type"] == "stage_change"
            ]
            path = ["new"]
            for move in moves:
                assert move["from_stage"] == path[-1]
                path.append(move["to_stage"])
            assert path[-1] == deal["stage"]
