from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta, timezone

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError

from app import clock
from app.db import changing, make_engine, migrate
from app.queries import records
from app.services.deals import move_deal
from app.stages import Stage
from app.tables import activities, contacts, deals, metadata, organizations
from tests.helpers import column, new_contact, new_deal, new_organization

NOW = datetime(2027, 3, 10, 12, tzinfo=UTC)


def test_foreign_keys_are_enforced(engine):
    with pytest.raises(IntegrityError), engine.begin() as connection:
        new_contact(connection, organization_id=99)


def test_the_migrations_make_the_tables_the_app_expects(connection):
    assert compare_metadata(MigrationContext.configure(connection), metadata) == []


def test_the_migrations_and_the_tables_have_the_same_checks(connection, tmp_path):
    direct = make_engine(tmp_path / "direct.db")
    metadata.create_all(direct)

    def checks(target):
        return {
            name: sorted(
                (c["name"], c["sqltext"])
                for c in inspect(target).get_check_constraints(name)
            )
            for name in metadata.tables
        }

    assert checks(connection) == checks(direct)
    assert sum(map(len, checks(connection).values())) == 9
    direct.dispose()


def test_migrating_again_keeps_the_data(engine):
    with changing(engine) as connection:
        new_organization(connection)
    with engine.begin() as connection:
        migrate(connection)
    with engine.connect() as connection:
        assert records.count(connection, organizations) == 1


def test_a_failed_migration_leaves_nothing_behind(tmp_path, monkeypatch):
    engine = make_engine(tmp_path / "failed.db")
    from alembic import op

    monkeypatch.setattr(op, "create_index", lambda *_args, **_options: 1 / 0)
    with pytest.raises(ZeroDivisionError), engine.begin() as connection:
        migrate(connection)
    assert inspect(engine).get_table_names() == []
    engine.dispose()


DEAL = {"name": "D", "stage": "new", "last_open_stage": "new", "position": 0}
DEAL |= {"value_cents": 0, "probability": 5}
NOTE = {"type": "note", "description": "Hi", "occurred_at": NOW}


@pytest.mark.parametrize(
    ("table", "values"),
    [
        (contacts, {"name": "A", "status": "friend"}),
        (deals, DEAL | {"stage": "maybe"}),
        (deals, DEAL | {"last_open_stage": "won"}),
        (deals, DEAL | {"value_cents": -1}),
        (deals, DEAL | {"probability": 101}),
        (deals, DEAL | {"stage": "won"}),
        (activities, NOTE),
        (activities, NOTE | {"contact_id": 1, "deal_id": 1}),
        (activities, NOTE | {"contact_id": 1, "type": "fax"}),
        (activities, NOTE | {"contact_id": 1, "done": True}),
    ],
)
def test_the_database_refuses_impossible_records(engine, table, values):
    with changing(engine) as connection:
        assert new_contact(connection) == 1
        assert new_deal(connection) == 1
    with pytest.raises(IntegrityError, match="CHECK"), changing(engine) as connection:
        records.add(connection, table, values)


def test_moments_come_back_in_utc_and_need_a_time_zone(connection):
    budapest = timezone(timedelta(hours=1))
    contact = new_contact(connection)
    values = NOTE | {"contact_id": contact}
    records.add(
        connection, activities, values | {"occurred_at": NOW.astimezone(budapest)}
    )
    saved = connection.scalar(select(activities.c.occurred_at))
    assert saved == NOW
    assert saved.utcoffset() == timedelta(0)

    with pytest.raises(Exception, match="time zone"):
        records.add(
            connection, activities, values | {"occurred_at": NOW.replace(tzinfo=None)}
        )


def test_a_deleted_records_id_is_not_used_again(connection):
    first = new_organization(connection)
    records.remove(connection, organizations, first)
    assert new_organization(connection) != first


def test_editing_updates_the_time_it_was_changed(connection, monkeypatch):
    contact = new_contact(connection)
    later = clock.now() + timedelta(hours=1)
    monkeypatch.setattr(clock, "now", lambda: later)
    records.change(connection, contacts, contact, {"name": "Grace"})
    saved = records.get(connection, contacts, contact)
    assert (saved["name"], saved["updated_at"]) == ("Grace", later)
    assert saved["created_at"] < later


def test_changes_at_the_same_time_wait_their_turn(engine):
    with changing(engine) as connection:
        ids = [new_deal(connection, name=str(number)) for number in range(20)]

    def move(deal_id):
        with changing(engine) as connection:
            move_deal(connection, deal_id, Stage.PROPOSAL, None)

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(move, ids))

    with engine.connect() as connection:
        assert len(column(connection, "proposal")) == 20
        places = connection.scalars(select(deals.c.position).order_by(deals.c.position))
        assert list(places) == list(range(20))
