"""Addresses for logged activities."""

from typing import Any

from fastapi import APIRouter

from app import schemas
from app.routes.connections import Changing, RecordPath
from app.services import activities, views

router = APIRouter(prefix="/api/activities", tags=["Activities"])


@router.post("", status_code=201, response_model=schemas.Entry)
def log_activity(connection: Changing, new: schemas.NewActivity) -> Any:
    return views.activity(connection, activities.log_activity(connection, new.sent()))


@router.patch("/{activity_id}", response_model=schemas.Entry)
def edit_activity(
    connection: Changing, activity_id: RecordPath, changes: schemas.ActivityChanges
) -> Any:
    activities.edit_activity(connection, activity_id, changes.sent())
    return views.activity(connection, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(connection: Changing, activity_id: RecordPath) -> None:
    activities.delete_activity(connection, activity_id)
