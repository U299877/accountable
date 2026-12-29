"""Adding and editing organizations."""

from typing import Any

from app.queries import records
from app.tables import organizations
from sqlalchemy import Connection


def add_organization(connection: Connection, values: dict[str, Any]) -> int:
    return records.add(connection, organizations, values)


def edit_organization(
    connection: Connection, organization_id: int, changes: dict[str, Any]
) -> None:
    records.change(connection, organizations, organization_id, changes)
