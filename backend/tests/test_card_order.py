from datetime import timedelta

import pytest

from app.errors import Conflict
from app.queries.lists import on_board
from app.services.deals import edit_deal, move_deal
from app.stages import Stage
from tests.conftest import TODAY
from tests.helpers import column, deal, new_deal


@pytest.fixture
def cards(connection):
    """New holds A, B, C and D from the top, and Proposal holds X and Y."""
    ids = {name: new_deal(connection, "new", name) for name in "DCBA"}
    return ids | {name: new_deal(connection, "proposal", name) for name in "YX"}


def test_a_new_deal_goes_to_the_top(connection, cards):
    assert column(connection, "new") == ["A", "B", "C", "D"]


@pytest.mark.parametrize(
    ("card", "above", "expected"),
    [
        ("C", "A", "CABD"),
        ("A", "C", "BACD"),
        ("D", "B", "ADBC"),
        ("A", None, "BCDA"),
        ("B", "C", "ABCD"),
        ("D", None, "ABCD"),
    ],
)
def test_moving_within_a_column(connection, cards, card, above, expected):
    move_deal(connection, cards[card], Stage.NEW, cards.get(above))
    assert "".join(column(connection, "new")) == expected


@pytest.mark.parametrize(
    ("above", "expected"), [("X", "BXY"), ("Y", "XBY"), (None, "XYB")]
)
def test_moving_to_another_column(connection, cards, above, expected):
    move_deal(connection, cards["B"], Stage.PROPOSAL, cards.get(above))
    assert "".join(column(connection, "proposal")) == expected
    assert column(connection, "new") == ["A", "C", "D"]


def test_moving_to_an_empty_column(connection, cards):
    move_deal(connection, cards["B"], Stage.QUALIFIED, None)
    assert column(connection, "qualified") == ["B"]


def test_a_stage_changed_by_form_goes_to_the_top(connection, cards):
    edit_deal(connection, cards["C"], {"stage": "proposal"})
    assert column(connection, "proposal") == ["C", "X", "Y"]


def test_editing_without_a_new_stage_keeps_the_place(connection, cards):
    edit_deal(connection, cards["C"], {"value_cents": 5, "stage": "new"})
    assert column(connection, "new") == ["A", "B", "C", "D"]


def test_a_card_that_has_left_the_column_is_a_conflict(connection, cards):
    for above in (cards["X"], 999):
        with pytest.raises(Conflict):
            move_deal(connection, cards["A"], Stage.NEW, above)
    assert column(connection, "new") == ["A", "B", "C", "D"]


def test_only_the_moved_deal_counts_as_changed(connection, cards, set_today):
    before = deal(connection, cards["X"])["updated_at"]
    set_today(TODAY + timedelta(days=1))
    move_deal(connection, cards["A"], Stage.PROPOSAL, cards["X"])
    assert deal(connection, cards["X"])["updated_at"] == before


def shown(connection, stage, today=TODAY):
    return "".join(
        card["name"] for card in on_board(connection, today) if card["stage"] == stage
    )


@pytest.fixture
def won(connection):
    """Won holds A, B, C and D from the top, but B is too old to show."""
    ages = {"D": 3, "C": 2, "B": 200, "A": 1}
    return {
        name: new_deal(connection, "won", name, close_date=TODAY - timedelta(days=days))
        for name, days in ages.items()
    }


@pytest.mark.parametrize(
    ("card", "above", "expected"),
    [
        ("D", "A", "DAC"),
        ("D", "C", "ADC"),
        ("A", "C", "ACD"),
        ("A", "D", "CAD"),
        ("A", None, "CDA"),
    ],
)
def test_moving_past_hidden_older_cards(connection, won, card, above, expected):
    assert shown(connection, "won") == "ACD"
    move_deal(connection, won[card], Stage.WON, won.get(above))
    assert shown(connection, "won") == expected
    assert sorted(column(connection, "won")) == ["A", "B", "C", "D"]


def test_dropping_a_card_into_won_among_hidden_cards(connection, won):
    move_deal(connection, new_deal(connection, name="X"), Stage.WON, won["C"])
    assert shown(connection, "won") == "AXCD"


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_the_board_shows_deals_closed_up_to_90_days_ago(connection, stage):
    new_deal(connection, stage, "1", close_date=TODAY - timedelta(days=91))
    new_deal(connection, stage, "0", close_date=TODAY - timedelta(days=90))
    assert shown(connection, stage) == "0"
    assert shown(connection, stage, TODAY + timedelta(days=1)) == ""


def test_open_deals_always_show_however_late(connection):
    new_deal(connection, "new", "L", close_date=TODAY - timedelta(days=400))
    new_deal(connection, "new", "N")
    assert shown(connection, "new") == "NL"
