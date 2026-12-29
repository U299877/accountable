"""Queries about deals and their places on the board."""

from datetime import date

from sqlalchemy import Connection, bindparam, func, select, update

from app.stages import Stage
from app.tables import deals


def positions(connection: Connection, stage: Stage) -> dict[int, int]:
    """Every deal in a stage with its place, from the top, including those the board hides."""
    statement = (
        select(deals.c.id, deals.c.position)
        .where(deals.c.stage == stage)
        .order_by(deals.c.position, deals.c.id)
    )
    return {deal_id: position for deal_id, position in connection.execute(statement)}


def set_positions(connection: Connection, places: dict[int, int]) -> None:
    if places:
        connection.execute(
            update(deals)
            .where(deals.c.id == bindparam("deal"))
            .values(position=bindparam("place")),
            [{"deal": deal_id, "place": place} for deal_id, place in places.items()],
        )


def totals_by_furthest_stage(connection: Connection) -> dict[Stage, tuple[int, int]]:
    """How many deals got as far as each stage and no further, and their value in cents."""
    totals: dict[Stage, tuple[int, int]] = {}
    statement = select(
        deals.c.stage,
        deals.c.last_open_stage,
        func.count(),
        func.sum(deals.c.value_cents),
    ).group_by(deals.c.stage, deals.c.last_open_stage)
    for stage, last_open_stage, number, value in connection.execute(statement):
        furthest = Stage.WON if stage == Stage.WON else Stage(last_open_stage)
        number_so_far, value_so_far = totals.get(furthest, (0, 0))
        totals[furthest] = (number_so_far + number, value_so_far + value)
    return totals


def won_since(connection: Connection, first_day: date) -> list[tuple[date, int]]:
    """The close date and value of every deal won since a day."""
    statement = select(deals.c.close_date, deals.c.value_cents).where(
        deals.c.stage == Stage.WON, deals.c.close_date >= first_day
    )
    return [(close_date, value) for close_date, value in connection.execute(statement)]
