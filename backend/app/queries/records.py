"""Queries that work the same way for every kind of record."""

from typing import Any

from app import clock
from app.errors import RecordNotFound
from sqlalchemy import (
    ColumnElement,
    Connection,
    Table,
    delete,
    func,
    insert,
    select,
    update,
)


def get(connection: Connection, table: Table, record_id: int) -> dict[str, Any]:
    row = (
        connection.execute(select(table).where(table.c.id == record_id))
        .mappings()
        .first()
    )
    if row is None:
        raise RecordNotFound
    return dict(row)


def add(connection: Connection, table: Table, values: dict[str, Any]) -> int:
    return connection.execute(insert(table).values(values)).inserted_primary_key[0]


def change(
    connection: Connection, table: Table, record_id: int, values: dict[str, Any]
) -> None:
    statement = update(table).where(table.c.id == record_id)
    if (
        connection.execute(
            statement.values(values | {"updated_at": clock.now()})
        ).rowcount
        == 0
    ):
        raise RecordNotFound


def remove(connection: Connection, table: Table, record_id: int) -> None:
    if connection.execute(delete(table).where(table.c.id == record_id)).rowcount == 0:
        raise RecordNotFound


def count(
    connection: Connection, table: Table, *conditions: ColumnElement[bool]
) -> int:
    return connection.scalar(select(func.count()).select_from(table).where(*conditions))
