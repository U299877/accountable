"""Addresses for deals."""

from typing import Any

from fastapi import APIRouter

from app import schemas
from app.routes.connections import Changing, Reading, RecordPath
from app.services import deals, deleting, views

router = APIRouter(prefix="/api/deals", tags=["Deals"])


@router.get("", response_model=list[schemas.Deal])
def list_deals(connection: Reading) -> Any:
    return views.all_deals(connection)


@router.post("", status_code=201, response_model=schemas.DealDetails)
def add_deal(connection: Changing, new: schemas.NewDeal) -> Any:
    return views.deal(connection, deals.add_deal(connection, new.sent()))


@router.get("/{deal_id}", response_model=schemas.DealDetails)
def get_deal(connection: Reading, deal_id: RecordPath) -> Any:
    return views.deal(connection, deal_id)


@router.patch("/{deal_id}", response_model=schemas.DealDetails)
def edit_deal(
    connection: Changing, deal_id: RecordPath, changes: schemas.DealChanges
) -> Any:
    deals.edit_deal(connection, deal_id, changes.sent())
    return views.deal(connection, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(connection: Changing, deal_id: RecordPath) -> None:
    deleting.delete_deal(connection, deal_id)


@router.get("/{deal_id}/timeline", response_model=list[schemas.Entry])
def get_deal_timeline(connection: Reading, deal_id: RecordPath) -> Any:
    return views.deal_timeline(connection, deal_id)


@router.post("/{deal_id}/move", response_model=schemas.DealDetails)
def move_deal(connection: Changing, deal_id: RecordPath, move: schemas.Move) -> Any:
    deals.move_deal(connection, deal_id, move.stage, move.before_id)
    return views.deal(connection, deal_id)
