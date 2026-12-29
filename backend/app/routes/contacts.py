"""Addresses for contacts."""

from typing import Any

from fastapi import APIRouter

from app import schemas
from app.routes.connections import Changing, Reading, RecordPath
from app.services import contacts, deleting, views

router = APIRouter(prefix="/api/contacts", tags=["Contacts"])


@router.get("", response_model=list[schemas.Contact])
def list_contacts(connection: Reading) -> Any:
    return views.all_contacts(connection)


@router.post("", status_code=201, response_model=schemas.ContactDetails)
def add_contact(connection: Changing, new: schemas.NewContact) -> Any:
    return views.contact(connection, contacts.add_contact(connection, new.sent()))


@router.get("/{contact_id}", response_model=schemas.ContactDetails)
def get_contact(connection: Reading, contact_id: RecordPath) -> Any:
    return views.contact(connection, contact_id)


@router.patch("/{contact_id}", response_model=schemas.ContactDetails)
def edit_contact(
    connection: Changing, contact_id: RecordPath, changes: schemas.ContactChanges
) -> Any:
    contacts.edit_contact(connection, contact_id, changes.sent())
    return views.contact(connection, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(connection: Changing, contact_id: RecordPath) -> None:
    deleting.delete_contact(connection, contact_id)


@router.get("/{contact_id}/timeline", response_model=list[schemas.Entry])
def get_contact_timeline(connection: Reading, contact_id: RecordPath) -> Any:
    return views.contact_timeline(connection, contact_id)
