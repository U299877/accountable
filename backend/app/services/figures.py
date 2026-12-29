"""The sums and dates behind the figures on the board and the dashboard."""

from collections.abc import Iterable
from datetime import date
from decimal import Decimal
from typing import Any

from sqlalchemy import Connection

from app.queries import deals as deal_queries
from app.stages import OPEN_STAGES, Stage


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """A deal is late from the day after its close date, if it's still open."""
    return stage in OPEN_STAGES and close_date is not None and close_date < today


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """A follow-up is overdue from the day after its date, until it's done."""
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date == today:
        return "due_today"
    return "overdue" if follow_up_date < today else "upcoming"


def expected_cents(value_cents: int, probability: int) -> Decimal:
    """Value times probability, exactly. Round only after adding up."""
    return Decimal(value_cents * probability) / 100


def totals(deals: Iterable[dict[str, Any]]) -> dict[str, Any]:
    """The number of deals, their value and their expected revenue. None of it is rounded."""
    deals = list(deals)
    return {
        "count": len(deals),
        "value_cents": sum(deal["value_cents"] for deal in deals),
        "expected_cents": sum(
            (
                expected_cents(deal["value_cents"], deal["probability"])
                for deal in deals
            ),
            Decimal(0),
        ),
    }


def last_months(today: date, number: int) -> list[date]:
    """The first day of each of the last months, oldest first, ending with this one."""
    this_month = today.year * 12 + today.month - 1
    return [
        date(month // 12, month % 12 + 1, 1)
        for month in range(this_month - number + 1, this_month + 1)
    ]


def won_by_month(connection: Connection, today: date) -> list[dict[str, Any]]:
    """The deals won in each of the last 12 months, by close date. Empty months are zero."""
    months: dict[date, dict[str, Any]] = {
        month: {"month": month, "count": 0, "value_cents": 0}
        for month in last_months(today, 12)
    }
    for close_date, value_cents in deal_queries.won_since(connection, min(months)):
        # Only a clock that has gone back could put a win after this month.
        if month := months.get(close_date.replace(day=1)):
            month["count"] += 1
            month["value_cents"] += value_cents
    return list(months.values())


def funnel(connection: Connection) -> list[dict[str, Any]]:
    """How many deals reached each stage up to Won, and their value.

    A deal that got as far as one stage counts in all the stages before it too.
    """
    furthest = deal_queries.totals_by_furthest_stage(connection)
    steps = []
    count = value_cents = 0
    for stage in (Stage.WON, *reversed(OPEN_STAGES)):
        number, value = furthest.get(stage, (0, 0))
        count += number
        value_cents += value
        steps.append({"stage": stage, "count": count, "value_cents": value_cents})
    return steps[::-1]
