from datetime import timedelta
from decimal import Decimal

import pytest

from app.services.deals import move_deal
from app.services.figures import expected_cents, funnel, is_late
from app.stages import Stage
from tests.conftest import TODAY
from tests.helpers import new_deal


@pytest.mark.parametrize(
    ("stage", "days", "late"),
    [
        ("new", -1, True),
        ("negotiation", -1, True),
        ("new", 0, False),
        ("new", 1, False),
        ("new", None, False),
        ("won", -1, False),
        ("lost", -1, False),
    ],
)
def test_d8_late_from_the_day_after_the_close_date(stage, days, late):
    close_date = None if days is None else TODAY + timedelta(days=days)
    assert is_late(stage, close_date, TODAY) is late


def test_d9_expected_revenue_is_exact():
    assert expected_cents(1_250_000, 35) == 437_500
    assert expected_cents(99_999_999_999, 100) == 99_999_999_999
    assert expected_cents(1, 5) == Decimal("0.05")
    # Rounding each one first would give 0
    assert sum(expected_cents(1, 5) for _ in range(20)) == 1


def reached(connection):
    return [step["count"] for step in funnel(connection)]


def test_the_funnel_is_empty_without_deals(connection):
    assert [step["stage"] for step in funnel(connection)] == list(Stage)[:5]
    assert reached(connection) == [0, 0, 0, 0, 0]
    assert [step["value_cents"] for step in funnel(connection)] == [0, 0, 0, 0, 0]


@pytest.mark.parametrize(
    ("stages", "expected"),
    [
        (["new"], [1, 0, 0, 0, 0]),
        (["proposal"], [1, 1, 1, 0, 0]),
        (["won"], [1, 1, 1, 1, 1]),
        (["lost"], [1, 0, 0, 0, 0]),
        (["new", "lost"], [1, 0, 0, 0, 0]),
        (["qualified", "lost"], [1, 1, 0, 0, 0]),
        (["proposal", "lost"], [1, 1, 1, 0, 0]),
        (["negotiation", "lost"], [1, 1, 1, 1, 0]),
        # Moved back: only the stage it's in now counts
        (["negotiation", "qualified"], [1, 1, 0, 0, 0]),
        (["negotiation", "qualified", "lost"], [1, 1, 0, 0, 0]),
        # Won, then lost: the last open stage it was in
        (["proposal", "won", "lost"], [1, 1, 1, 0, 0]),
        (["won", "lost"], [1, 0, 0, 0, 0]),
        (["proposal", "won", "new"], [1, 0, 0, 0, 0]),
        (["lost", "won"], [1, 1, 1, 1, 1]),
    ],
)
def test_h5_the_funnel_counts_a_deal_as_far_as_it_got(connection, stages, expected):
    deal_id = new_deal(connection, stages[0])
    for stage in stages[1:]:
        move_deal(connection, deal_id, Stage(stage), None)
    assert reached(connection) == expected


def test_h5_the_funnel_adds_up_values_whatever_the_dates(connection):
    new_deal(connection, "won", value_cents=100, close_date=TODAY - timedelta(days=900))
    new_deal(connection, "proposal", value_cents=20)
    new_deal(connection, "new", value_cents=3)
    assert [step["value_cents"] for step in funnel(connection)] == [
        123,
        120,
        120,
        100,
        100,
    ]
    assert reached(connection) == [3, 2, 2, 1, 1]
