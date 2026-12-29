"""What each screen shows, put together from the queries and the rules."""

from typing import Any

from sqlalchemy import Connection, or_, select

from app import clock
from app.errors import RecordNotFound
from app.queries import lists, records
from app.services import deleting, figures
from app.stages import OPEN_STAGES, Stage
from app.tables import activities, contacts, deals, organizations

Row = dict[str, Any]


def _only(rows: list[Row]) -> Row:
    if not rows:
        raise RecordNotFound
    return rows[0]


def _deals(rows: list[Row]) -> list[Row]:
    today = clock.today()
    return [
        row
        | {
            "late": figures.is_late(row["stage"], row["close_date"], today),
            "expected_cents": figures.expected_cents(
                row["value_cents"], row["probability"]
            ),
        }
        for row in rows
    ]


def _entries(rows: list[Row]) -> list[Row]:
    today = clock.today()
    return [
        row
        | {
            "follow_up_state": figures.follow_up_state(
                row["follow_up_date"], row["done"], today
            )
        }
        for row in rows
    ]


def all_organizations(connection: Connection) -> list[Row]:
    return lists.organization_rows(connection)


def all_contacts(connection: Connection) -> list[Row]:
    return lists.contact_rows(connection)


def all_deals(connection: Connection) -> list[Row]:
    return _deals(lists.deal_rows(connection))


def organization(connection: Connection, organization_id: int) -> Row:
    row = _only(
        lists.organization_rows(connection, organizations.c.id == organization_id)
    )
    linked = _deals(
        lists.deal_rows(connection, deals.c.organization_id == organization_id)
    )
    won = figures.totals(deal for deal in linked if deal["stage"] == Stage.WON)
    return row | {
        "contacts": lists.contact_rows(
            connection, contacts.c.organization_id == organization_id
        ),
        "deals": linked,
        "won_value_cents": won["value_cents"],
        "links": deleting.organization_links(connection, organization_id),
    }


def contact(connection: Connection, contact_id: int) -> Row:
    row = _only(lists.contact_rows(connection, contacts.c.id == contact_id))
    return row | {
        "deals": _deals(lists.deal_rows(connection, deals.c.contact_id == contact_id)),
        "links": deleting.contact_links(connection, contact_id),
    }


def deal(connection: Connection, deal_id: int) -> Row:
    row = _only(_deals(lists.deal_rows(connection, deals.c.id == deal_id)))
    return row | {"links": deleting.deal_links(connection, deal_id)}


def activity(connection: Connection, activity_id: int) -> Row:
    return _only(_entries(lists.entries(connection, activities.c.id == activity_id)))


def contact_timeline(connection: Connection, contact_id: int) -> list[Row]:
    """The contact's own entries, and those of the deals where they're the main contact."""
    records.get(connection, contacts, contact_id)
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    theirs = or_(
        activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)
    )
    return _entries(lists.entries(connection, theirs))


def deal_timeline(connection: Connection, deal_id: int) -> list[Row]:
    records.get(connection, deals, deal_id)
    return _entries(lists.entries(connection, activities.c.deal_id == deal_id))


def pipeline(connection: Connection) -> Row:
    cards = _deals(lists.on_board(connection, clock.today()))
    columns = {
        stage: [card for card in cards if card["stage"] == stage] for stage in Stage
    }
    return {
        "columns": [
            {"stage": stage, **figures.totals(column), "deals": column}
            for stage, column in columns.items()
        ],
        "open": figures.totals(card for card in cards if card["stage"] in OPEN_STAGES),
        "closed_days": lists.BOARD_DAYS,
    }


def dashboard(connection: Connection) -> Row:
    today = clock.today()
    open_deals = lists.deal_rows(connection, deals.c.stage.in_(OPEN_STAGES))
    months = figures.won_by_month(connection, today)
    return {
        "today": today,
        "won_this_month": months[-1],
        "open": figures.totals(open_deals),
        "won_by_month": months,
        "open_by_stage": [
            {
                "stage": stage,
                **figures.totals(deal for deal in open_deals if deal["stage"] == stage),
            }
            for stage in OPEN_STAGES
        ],
        "funnel": figures.funnel(connection),
        "follow_ups": _entries(lists.open_follow_ups(connection)),
        "recent_activity": _entries(lists.entries(connection, limit=10)),
    }
