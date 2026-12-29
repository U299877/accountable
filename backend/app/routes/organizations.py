"""Addresses for organizations."""

from typing import Any

from fastapi import APIRouter

from app import schemas
from app.routes.connections import Changing, Reading, RecordPath
from app.services import deleting, organizations, views

router = APIRouter(prefix="/api/organizations", tags=["Organizations"])


@router.get("", response_model=list[schemas.Organization])
def list_organizations(connection: Reading) -> Any:
    return views.all_organizations(connection)


@router.post("", status_code=201, response_model=schemas.OrganizationDetails)
def add_organization(connection: Changing, new: schemas.NewOrganization) -> Any:
    return views.organization(
        connection, organizations.add_organization(connection, new.sent())
    )


@router.get("/{organization_id}", response_model=schemas.OrganizationDetails)
def get_organization(connection: Reading, organization_id: RecordPath) -> Any:
    return views.organization(connection, organization_id)


@router.patch("/{organization_id}", response_model=schemas.OrganizationDetails)
def edit_organization(
    connection: Changing,
    organization_id: RecordPath,
    changes: schemas.OrganizationChanges,
) -> Any:
    organizations.edit_organization(connection, organization_id, changes.sent())
    return views.organization(connection, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(connection: Changing, organization_id: RecordPath) -> None:
    deleting.delete_organization(connection, organization_id)
