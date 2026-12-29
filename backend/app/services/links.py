"""Checks that the records something is being linked to still exist."""

from typing import Any

from sqlalchemy import Connection

from app.errors import InvalidInput
from app.queries import records
from app.tables import contacts, deals, organizations

LINKS = {"organization_id": organizations, "contact_id": contacts, "deal_id": deals}


def check_links(connection: Connection, values: dict[str, Any]) -> None:
    for field, table in LINKS.items():
        linked = values.get(field)
        if linked is not None and not records.count(
            connection, table, table.c.id == linked
        ):
            kind = field.removesuffix("_id")
            raise InvalidInput(
                field, f"That {kind} doesn't exist any more. Choose another one."
            )
