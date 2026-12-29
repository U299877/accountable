"""Short ways to add and read records in tests."""

from sqlalchemy import select

from app import clock
from app.queries import records
from app.services.deals import add_deal
from app.tables import activities, contacts, deals, organizations


def new_organization(connection, name="Acme"):
    return records.add(connection, organizations, {"name": name})


def new_contact(connection, name="Ada", **values):
    return records.add(connection, contacts, {"name": name} | values)


def new_deal(connection, stage="new", name="A deal", value_cents=100_000, **values):
    return add_deal(
        connection, {"name": name, "stage": stage, "value_cents": value_cents} | values
    )


def new_note(connection, **owner):
    values = {"type": "note", "description": "Hello", "occurred_at": clock.now()}
    return records.add(connection, activities, values | owner)


def deal(connection, deal_id):
    return records.get(connection, deals, deal_id)


def status(connection, contact_id):
    return records.get(connection, contacts, contact_id)["status"]


def entries(connection, deal_id):
    """The descriptions in a deal's timeline, oldest first."""
    statement = select(activities.c.description).where(activities.c.deal_id == deal_id)
    return list(connection.scalars(statement.order_by(activities.c.id)))


def column(connection, stage):
    """The names of the deals in a stage, from the top, hidden ones included."""
    statement = select(deals.c.name).where(deals.c.stage == stage)
    return list(connection.scalars(statement.order_by(deals.c.position)))
