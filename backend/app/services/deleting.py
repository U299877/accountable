"""Deleting records, and the counts the confirmation gives first.

The database itself blanks the links to a deleted record and deletes its activities.
"""

from sqlalchemy import Connection

from app.queries import records
from app.tables import activities, contacts, deals, organizations


def organization_links(connection: Connection, organization_id: int) -> dict[str, int]:
    """What will be kept, with no organization."""
    return {
        "contacts": records.count(
            connection, contacts, contacts.c.organization_id == organization_id
        ),
        "deals": records.count(
            connection, deals, deals.c.organization_id == organization_id
        ),
    }


def contact_links(connection: Connection, contact_id: int) -> dict[str, int]:
    """The deals that will be kept, and the activities that will be deleted."""
    return {
        "deals": records.count(connection, deals, deals.c.contact_id == contact_id),
        "activities": records.count(
            connection, activities, activities.c.contact_id == contact_id
        ),
    }


def deal_links(connection: Connection, deal_id: int) -> dict[str, int]:
    """The logged activities that will be deleted. Its stage history goes too, uncounted."""
    return {
        "activities": records.count(
            connection,
            activities,
            activities.c.deal_id == deal_id,
            activities.c.type != "stage_change",
        )
    }


def delete_organization(connection: Connection, organization_id: int) -> None:
    records.remove(connection, organizations, organization_id)


def delete_contact(connection: Connection, contact_id: int) -> None:
    records.remove(connection, contacts, contact_id)


def delete_deal(connection: Connection, deal_id: int) -> None:
    records.remove(connection, deals, deal_id)
