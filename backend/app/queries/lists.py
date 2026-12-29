"""Records as the screens show them: with linked names and counts."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import ColumnElement, Connection, Select, func, select

from app.stages import OPEN_STAGES
from app.tables import activities, contacts, deals, organizations

# Won and Lost show only the deals closed in this many days.
BOARD_DAYS = 90

Row = dict[str, Any]


def _rows(connection: Connection, statement: Select) -> list[Row]:
    return [dict(row) for row in connection.execute(statement).mappings()]


def organization_rows(
    connection: Connection, *conditions: ColumnElement[bool]
) -> list[Row]:
    people = (
        select(contacts.c.organization_id, func.count().label("number"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    pipeline = (
        select(
            deals.c.organization_id,
            func.count().label("number"),
            func.sum(deals.c.value_cents).label("value"),
        )
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    statement = (
        select(
            organizations,
            func.coalesce(people.c.number, 0).label("contact_count"),
            func.coalesce(pipeline.c.number, 0).label("open_deal_count"),
            func.coalesce(pipeline.c.value, 0).label("open_value_cents"),
        )
        .outerjoin(people, people.c.organization_id == organizations.c.id)
        .outerjoin(pipeline, pipeline.c.organization_id == organizations.c.id)
        .where(*conditions)
        .order_by(organizations.c.name, organizations.c.id)
    )
    return _rows(connection, statement)


def contact_rows(connection: Connection, *conditions: ColumnElement[bool]) -> list[Row]:
    statement = (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .where(*conditions)
        .order_by(contacts.c.name, contacts.c.id)
    )
    return _rows(connection, statement)


def _deals() -> Select:
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
    )


def deal_rows(connection: Connection, *conditions: ColumnElement[bool]) -> list[Row]:
    order = (deals.c.close_date.is_(None), deals.c.close_date, deals.c.id)
    return _rows(connection, _deals().where(*conditions).order_by(*order))


def on_board(connection: Connection, today: date) -> list[Row]:
    """The deals the board shows, in card order within each stage."""
    recent = deals.c.close_date >= today - timedelta(days=BOARD_DAYS)
    statement = _deals().where(deals.c.stage.in_(OPEN_STAGES) | recent)
    return _rows(connection, statement.order_by(deals.c.stage, deals.c.position))


def _entries() -> Select:
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
    )


def entries(
    connection: Connection, *conditions: ColumnElement[bool], limit: int | None = None
) -> list[Row]:
    """Activities and stage changes, newest first."""
    order = (activities.c.occurred_at.desc(), activities.c.id.desc())
    return _rows(
        connection, _entries().where(*conditions).order_by(*order).limit(limit)
    )


def open_follow_ups(connection: Connection) -> list[Row]:
    """Every follow-up not done, the earliest first, so the overdue ones lead."""
    to_do = activities.c.follow_up_date.is_not(None) & activities.c.done.is_(False)
    order = (activities.c.follow_up_date, activities.c.id)
    return _rows(connection, _entries().where(to_do).order_by(*order))
