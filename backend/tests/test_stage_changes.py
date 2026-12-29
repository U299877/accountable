"""D1 to D7 and A6, by dragging, by form and when adding."""

from datetime import date, timedelta

import pytest

from app import clock
from app.db import changing
from app.errors import InvalidInput, RecordNotFound
from app.services import deals as service
from app.services.deals import add_deal, edit_deal, move_deal
from app.stages import Stage
from tests.conftest import TODAY
from tests.helpers import deal, entries, new_contact, new_deal, status

USUAL = [("new", 5), ("qualified", 15), ("proposal", 35), ("negotiation", 60)]
USUAL += [("won", 100), ("lost", 0)]
SOON = TODAY + timedelta(days=20)


def drag(connection, deal_id, stage):
    move_deal(connection, deal_id, Stage(stage), None)


def use_form(connection, deal_id, stage):
    edit_deal(connection, deal_id, {"stage": stage})


both_ways = pytest.mark.parametrize("change", [drag, use_form])


@both_ways
@pytest.mark.parametrize(("stage", "probability"), USUAL)
def test_d1_a_deal_takes_its_new_stages_probability(
    connection, change, stage, probability
):
    start = "proposal" if stage == "new" else "new"
    deal_id = new_deal(connection, start, probability=42)
    change(connection, deal_id, stage)
    assert deal(connection, deal_id)["probability"] == probability


def test_d1_a_probability_set_by_hand_is_kept_until_the_stage_changes(connection):
    deal_id = new_deal(connection, "proposal")
    edit_deal(connection, deal_id, {"probability": 80})
    edit_deal(connection, deal_id, {"name": "Renamed", "stage": "proposal"})
    drag(connection, deal_id, "proposal")
    assert deal(connection, deal_id)["probability"] == 80
    drag(connection, deal_id, "negotiation")
    assert deal(connection, deal_id)["probability"] == 60


@both_ways
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_d2_closing_sets_the_close_date_to_today(connection, change, stage):
    deal_id = new_deal(connection, "proposal", close_date=SOON)
    change(connection, deal_id, stage)
    assert deal(connection, deal_id)["close_date"] == TODAY


@both_ways
@pytest.mark.parametrize(("old", "new"), [("won", "lost"), ("lost", "won")])
def test_d2_going_between_won_and_lost_sets_it_too(connection, change, old, new):
    deal_id = new_deal(connection, old, close_date=date(2027, 1, 5))
    change(connection, deal_id, new)
    assert deal(connection, deal_id)["close_date"] == TODAY


def test_d2_the_close_date_can_be_corrected_but_not_blank_or_in_the_future(connection):
    deal_id = new_deal(connection, "won")
    edit_deal(connection, deal_id, {"close_date": date(2027, 2, 1)})
    for wrong in (None, TODAY + timedelta(days=1)):
        with pytest.raises(InvalidInput) as problem:
            edit_deal(connection, deal_id, {"close_date": wrong})
        assert problem.value.field == "close_date"
    assert deal(connection, deal_id)["close_date"] == date(2027, 2, 1)
    edit_deal(connection, deal_id, {"close_date": TODAY})


@both_ways
@pytest.mark.parametrize("old", ["won", "lost"])
def test_d3_reopening_clears_the_close_date(connection, change, old):
    deal_id = new_deal(connection, old)
    change(connection, deal_id, "negotiation")
    assert deal(connection, deal_id)["close_date"] is None


@both_ways
def test_d3_moving_between_open_stages_keeps_the_close_date(connection, change):
    deal_id = new_deal(connection, "new", close_date=SOON)
    change(connection, deal_id, "proposal")
    assert deal(connection, deal_id)["close_date"] == SOON


@both_ways
def test_d4_winning_makes_the_main_contact_a_customer_for_good(connection, change):
    ada, grace = new_contact(connection), new_contact(connection, "Grace")
    deal_id = new_deal(connection, "proposal", contact_id=ada)
    change(connection, deal_id, "won")
    assert (status(connection, ada), status(connection, grace)) == ("customer", "lead")
    change(connection, deal_id, "proposal")
    assert status(connection, ada) == "customer"


@both_ways
def test_d4_winning_works_without_a_contact_and_losing_changes_none(connection, change):
    change(connection, new_deal(connection), "won")
    ada = new_contact(connection)
    change(connection, new_deal(connection, contact_id=ada), "lost")
    assert status(connection, ada) == "lead"


def test_d4_a_contact_chosen_while_winning_is_the_one_who_becomes_a_customer(
    connection,
):
    ada, grace = new_contact(connection), new_contact(connection, "Grace")
    deal_id = new_deal(connection, contact_id=ada)
    edit_deal(connection, deal_id, {"stage": "won", "contact_id": grace})
    assert (status(connection, ada), status(connection, grace)) == ("lead", "customer")


def test_d4_a_new_contact_on_a_won_deal_is_not_changed(connection):
    deal_id = new_deal(connection, "won")
    ada = new_contact(connection)
    edit_deal(connection, deal_id, {"contact_id": ada})
    assert status(connection, ada) == "lead"


def test_d5_what_is_typed_with_a_stage_change_wins(connection):
    deal_id = new_deal(connection, "won")
    edit_deal(
        connection,
        deal_id,
        {"stage": "proposal", "probability": 50, "close_date": SOON},
    )
    saved = deal(connection, deal_id)
    assert (saved["probability"], saved["close_date"]) == (50, SOON)

    edit_deal(connection, deal_id, {"stage": "won", "close_date": date(2027, 2, 1)})
    assert deal(connection, deal_id)["close_date"] == date(2027, 2, 1)


@pytest.mark.parametrize(("stage", "fixed"), [("won", 100), ("lost", 0)])
def test_d5_won_and_lost_have_fixed_probabilities(connection, stage, fixed):
    deal_id = new_deal(connection)
    edit_deal(connection, deal_id, {"stage": stage, "probability": 50})
    assert deal(connection, deal_id)["probability"] == fixed
    edit_deal(connection, deal_id, {"probability": 50})
    assert deal(connection, deal_id)["probability"] == fixed
    assert (
        deal(connection, new_deal(connection, stage, probability=50))["probability"]
        == fixed
    )


@pytest.mark.parametrize(("stage", "probability"), USUAL)
def test_d6_a_deal_added_at_a_stage_follows_the_same_rules(
    connection, stage, probability
):
    ada = new_contact(connection)
    saved = deal(connection, new_deal(connection, stage, contact_id=ada))
    closed = stage in ("won", "lost")
    assert saved["probability"] == probability
    assert saved["close_date"] == (TODAY if closed else None)
    assert status(connection, ada) == ("customer" if stage == "won" else "lead")


def test_d6_a_deal_starts_as_new_and_keeps_what_was_typed(connection):
    typed = {"name": "D", "value_cents": 1, "probability": 0, "close_date": SOON}
    saved = deal(connection, add_deal(connection, typed))
    assert (saved["stage"], saved["probability"], saved["close_date"]) == (
        "new",
        0,
        SOON,
    )


def test_d6_a_deal_cannot_be_added_as_won_in_the_future(connection):
    with pytest.raises(InvalidInput):
        new_deal(connection, "won", close_date=SOON)


@both_ways
@pytest.mark.parametrize("failing", ["_make_customer", "_place"])
def test_d7_nothing_is_saved_if_one_part_fails(engine, monkeypatch, change, failing):
    with changing(engine) as connection:
        ada = new_contact(connection)
        deal_id = new_deal(connection, "proposal", contact_id=ada, close_date=SOON)
        before = deal(connection, deal_id)

    def fail(*_args, **_options):
        raise RuntimeError

    monkeypatch.setattr(service, failing, fail)
    with pytest.raises(RuntimeError), changing(engine) as connection:
        change(connection, deal_id, "won")

    with engine.connect() as connection:
        assert deal(connection, deal_id) == before
        assert entries(connection, deal_id) == []
        assert status(connection, ada) == "lead"


@both_ways
def test_a6_each_stage_change_adds_one_entry(connection, change):
    deal_id = new_deal(connection, "proposal")
    for stage in ("negotiation", "won", "new"):
        change(connection, deal_id, stage)
    assert entries(connection, deal_id) == [
        "Moved from Proposal to Negotiation",
        "Moved from Negotiation to Won",
        "Moved from Won to New",
    ]


def test_a6_adding_a_deal_or_keeping_its_stage_adds_no_entry(connection):
    deal_id = new_deal(connection, "won")
    drag(connection, deal_id, "won")
    edit_deal(connection, deal_id, {"stage": "won", "name": "Renamed"})
    assert entries(connection, deal_id) == []


def test_a_deal_that_does_not_exist_is_not_found(connection):
    for change in (drag, use_form):
        with pytest.raises(RecordNotFound):
            change(connection, 99, "won")


def test_today_comes_from_the_clock(connection, set_today):
    deal_id = new_deal(connection)
    set_today(date(2027, 12, 31))
    drag(connection, deal_id, "won")
    assert (
        deal(connection, deal_id)["close_date"] == clock.today() == date(2027, 12, 31)
    )
