"""Adding and editing contacts."""

from typing import Any

from app.queries import records
from app.services.links import check_links
from app.tables import contacts
from sqlalchemy import Connection


def add_contact(connection: Connection, values: dict[str, Any]) -> int:
    check_links(connection, values)
    return records.add(connection, contacts, values)


def edit_contact(
    connection: Connection, contact_id: int, changes: dict[str, Any]
) -> None:
    check_links(connection, changes)
    records.change(connection, contacts, contact_id, changes)
