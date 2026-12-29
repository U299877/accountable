"""Queries that work the same way for every kind of record."""

from typing import Any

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

from app import clock
from app.errors import RecordNotFound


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
    return connection.execute(
        insert(table).values(values).returning(table.c.id)
    ).scalar_one()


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
    statement = select(func.count()).select_from(table).where(*conditions)
    return connection.execute(statement).scalar_one()
