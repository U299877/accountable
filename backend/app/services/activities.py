"""Logging, editing and deleting activities. Stage changes are history, so they can't be."""

from typing import Any

from sqlalchemy import Connection

from app import clock
from app.errors import Conflict, InvalidInput
from app.queries import records
from app.services.links import check_links
from app.tables import activities


def log_activity(connection: Connection, values: dict[str, Any]) -> int:
    if (values.get("contact_id") is None) == (values.get("deal_id") is None):
        raise InvalidInput(
            "contact_id", "Log an activity on either a contact or a deal."
        )
    check_links(connection, values)
    if values.get("occurred_at") is None:
        values = values | {"occurred_at": clock.now()}
    _check(values)
    return records.add(connection, activities, values)


def edit_activity(
    connection: Connection, activity_id: int, changes: dict[str, Any]
) -> None:
    before = _get_logged(connection, activity_id)
    if "follow_up_date" in changes and changes["follow_up_date"] is None:
        changes = changes | {"done": False}
    _check(before | changes)
    records.change(connection, activities, activity_id, changes)


def delete_activity(connection: Connection, activity_id: int) -> None:
    _get_logged(connection, activity_id)
    records.remove(connection, activities, activity_id)


def _get_logged(connection: Connection, activity_id: int) -> dict[str, Any]:
    activity = records.get(connection, activities, activity_id)
    if activity["type"] == "stage_change":
        raise Conflict(
            "A change of stage is part of the deal's history, so it stays as it is."
        )
    return activity


def _check(activity: dict[str, Any]) -> None:
    if activity["occurred_at"] > clock.now():
        raise InvalidInput(
            "occurred_at", "An activity can't have happened in the future."
        )
    if activity.get("done") and activity.get("follow_up_date") is None:
        raise InvalidInput(
            "done", "Only an activity with a follow-up date can be marked done."
        )
