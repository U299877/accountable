"""Adding, editing and moving deals.

Every change of stage goes through `_enter_stage`, wherever it was made, so the rules are
always the same. Call these inside `db.changing`, so a change is saved whole or not at all.
"""

from datetime import date
from typing import Any

from sqlalchemy import Connection

from app import clock
from app.errors import Conflict, InvalidInput
from app.queries import deals as deal_queries
from app.queries import records
from app.services.links import check_links
from app.stages import CLOSED_STAGES, USUAL_PROBABILITY, Stage
from app.tables import activities, contacts, deals


def add_deal(connection: Connection, values: dict[str, Any]) -> int:
    """Adds a deal at the top of its column. A probability or date of None means not typed."""
    check_links(connection, values)
    typed = {name: value for name, value in values.items() if value is not None}
    stage = Stage(typed.get("stage", Stage.NEW))
    # A deal added straight to Won or Lost was never in an open stage, so it counts from New.
    deal: dict[str, Any] = {"last_open_stage": Stage.NEW} | _enter_stage(
        None, stage, typed
    )
    _check_closed(deal)

    deal_id = records.add(connection, deals, deal | {"position": 0})
    _place(connection, deal_id, stage, at_top=True)
    if stage == Stage.WON:
        _make_customer(connection, deal.get("contact_id"))
    return deal_id


def edit_deal(connection: Connection, deal_id: int, changes: dict[str, Any]) -> None:
    """Changes only the fields given. A new stage puts the deal at the top of its column."""
    before = records.get(connection, deals, deal_id)
    check_links(connection, changes)
    stage = Stage(changes.get("stage", before["stage"]))
    if stage == before["stage"]:
        _save(connection, before, changes)
    else:
        _save(connection, before, _enter_stage(Stage(before["stage"]), stage, changes))
        _place(connection, deal_id, stage, at_top=True)


def move_deal(
    connection: Connection, deal_id: int, stage: Stage, before_id: int | None
) -> None:
    """Drops a card above another one, or at the end of the column if `before_id` is None."""
    before = records.get(connection, deals, deal_id)
    if stage != before["stage"]:
        _save(connection, before, _enter_stage(Stage(before["stage"]), stage, {}))
    _place(connection, deal_id, stage, before_id)


def _enter_stage(
    old: Stage | None, new: Stage, typed: dict[str, Any]
) -> dict[str, Any]:
    """The fields to save when a deal enters a stage. Anything typed at the same time wins."""
    values: dict[str, Any] = {"stage": new, "probability": USUAL_PROBABILITY[new]}
    if new in CLOSED_STAGES:
        values["close_date"] = clock.today()
    else:
        values["last_open_stage"] = new
        if old in CLOSED_STAGES:
            values["close_date"] = None
    return values | typed | {"stage": new}


def _save(
    connection: Connection, before: dict[str, Any], changes: dict[str, Any]
) -> None:
    """Saves changes to a deal, with everything that comes with a change of stage."""
    after = before | changes
    _check_closed(after)
    records.change(
        connection, deals, before["id"], changes | {"probability": after["probability"]}
    )
    if after["stage"] == before["stage"]:
        return
    _record_stage_change(
        connection, before["id"], Stage(before["stage"]), Stage(after["stage"])
    )
    if after["stage"] == Stage.WON:
        _make_customer(connection, after["contact_id"])


def _check_closed(deal: dict[str, Any]) -> None:
    """Won and Lost have a fixed probability, and a close date that isn't in the future."""
    stage = Stage(deal["stage"])
    if stage not in CLOSED_STAGES:
        return
    deal["probability"] = USUAL_PROBABILITY[stage]
    close_date: date | None = deal["close_date"]
    if close_date is None:
        raise InvalidInput("close_date", f"A deal in {stage.label} needs a close date.")
    if close_date > clock.today():
        raise InvalidInput(
            "close_date",
            f"The close date of a deal in {stage.label} can't be in the future.",
        )


def _record_stage_change(
    connection: Connection, deal_id: int, old: Stage, new: Stage
) -> None:
    records.add(
        connection,
        activities,
        {
            "type": "stage_change",
            "deal_id": deal_id,
            "description": f"Moved from {old.label} to {new.label}",
            "from_stage": old,
            "to_stage": new,
            "occurred_at": clock.now(),
        },
    )


def _make_customer(connection: Connection, contact_id: int | None) -> None:
    if contact_id is not None:
        records.change(connection, contacts, contact_id, {"status": "customer"})


def _place(
    connection: Connection,
    deal_id: int,
    stage: Stage,
    before_id: int | None = None,
    at_top: bool = False,
) -> None:
    """Puts a deal in its place and renumbers the column, hidden older cards included."""
    current = deal_queries.positions(connection, stage)
    order = [other for other in current if other != deal_id]
    if at_top:
        index = 0
    elif before_id is None:
        index = len(order)
    elif before_id in order:
        index = order.index(before_id)
    else:
        raise Conflict(
            "The board has changed since you opened it, so the deal wasn't moved."
        )
    order.insert(index, deal_id)
    deal_queries.set_positions(
        connection,
        {deal: place for place, deal in enumerate(order) if current[deal] != place},
    )
