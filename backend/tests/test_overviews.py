"""The board's and the dashboard's figures."""

import json
from datetime import date, timedelta
from pathlib import Path

import pytest

from app.services.figures import last_months, won_by_month
from app.stages import Stage
from tests.conftest import TODAY
from tests.helpers import new_deal

EXAMPLES = json.loads(
    (Path(__file__).parents[2] / "test-data" / "board-figures.json").read_text("utf-8")
)["examples"]
NOTHING = {"count": 0, "value_cents": 0, "expected_cents": 0}


def add(client, **values):
    response = client.post(
        "/api/deals", json={"name": "D", "value_cents": 100} | values
    )
    assert response.status_code == 201
    return response.json()["id"]


@pytest.mark.parametrize("example", EXAMPLES, ids=lambda example: example["name"])
def test_the_boards_figures_match_the_shared_examples(client, example):
    for deal in example["deals"]:
        add(client, **deal)
    board = client.get("/api/pipeline").json()
    assert board["open"] == example["open"]
    figures = {
        column["stage"]: {name: column[name] for name in NOTHING}
        for column in board["columns"]
    }
    assert figures == {stage: example["columns"].get(stage, NOTHING) for stage in Stage}

    dashboard = client.get("/api/dashboard").json()
    assert dashboard["open"] == example["open"]
    by_stage = {step.pop("stage"): step for step in dashboard["open_by_stage"]}
    assert by_stage == {stage: figures[stage] for stage in list(Stage)[:4]}


def test_the_boards_columns_and_closed_deals(client):
    for days in (90, 91):
        add(client, stage="won", close_date=str(TODAY - timedelta(days=days)))
    board = client.get("/api/pipeline").json()
    assert [column["stage"] for column in board["columns"]] == list(Stage)
    assert (board["columns"][4]["count"], board["closed_days"]) == (1, 90)


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        (date(2027, 3, 1), date(2026, 4, 1), date(2027, 3, 1)),
        (date(2027, 3, 31), date(2026, 4, 1), date(2027, 3, 1)),
        (date(2027, 12, 31), date(2027, 1, 1), date(2027, 12, 1)),
        (date(2028, 1, 1), date(2027, 2, 1), date(2028, 1, 1)),
    ],
)
def test_the_last_twelve_months(today, first, last):
    months = last_months(today, 12)
    assert (len(months), months[0], months[-1]) == (12, first, last)
    assert months == sorted(set(months))


def test_wins_count_in_the_month_they_closed(connection):
    for day in (
        "2026-03-31",
        "2026-04-01",
        "2026-12-31",
        "2027-01-01",
        "2027-02-28",
        "2027-03-10",
    ):
        new_deal(connection, "won", value_cents=5, close_date=date.fromisoformat(day))
    new_deal(connection, "lost", close_date=date(2027, 1, 1))
    counts = [month["count"] for month in won_by_month(connection, TODAY)]
    assert counts == [1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]
    assert sum(month["value_cents"] for month in won_by_month(connection, TODAY)) == 25


def test_an_empty_dashboard_and_board(client):
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["open"] == NOTHING
    assert dashboard["won_this_month"] == {
        "month": "2027-03-01",
        "count": 0,
        "value_cents": 0,
    }
    assert (len(dashboard["won_by_month"]), len(dashboard["funnel"])) == (12, 5)
    assert dashboard["follow_ups"] == dashboard["recent_activity"] == []
    assert all(
        column["deals"] == []
        for column in client.get("/api/pipeline").json()["columns"]
    )


def test_the_dashboard_follows_a_win(client):
    deal = add(client, value_cents=5_000, stage="negotiation")
    before = client.get("/api/dashboard").json()
    client.post(f"/api/deals/{deal}/move", json={"stage": "won", "before_id": None})
    after = client.get("/api/dashboard").json()
    assert (before["open"]["count"], after["open"]["count"]) == (1, 0)
    assert (
        before["won_this_month"]["count"],
        after["won_this_month"]["value_cents"],
    ) == (0, 5_000)
    assert [step["count"] for step in after["funnel"]] == [1, 1, 1, 1, 1]
    assert after["recent_activity"][0]["description"] == "Moved from Negotiation to Won"
    assert after["recent_activity"][0]["deal_name"] == "D"


def test_follow_ups_are_those_not_done_with_overdue_first(client):
    deal = add(client)
    for text, days, done in (
        ("later", 5, False),
        ("overdue", -3, False),
        ("done", -9, True),
        ("today", 0, False),
    ):
        follow_up = {"follow_up_date": str(TODAY + timedelta(days=days)), "done": done}
        activity = {"type": "call", "description": text, "deal_id": deal}
        client.post("/api/activities", json=activity | follow_up)
    client.post(
        "/api/activities", json={"type": "note", "description": "none", "deal_id": deal}
    )

    follow_ups = client.get("/api/dashboard").json()["follow_ups"]
    assert [
        (entry["description"], entry["follow_up_state"]) for entry in follow_ups
    ] == [
        ("overdue", "overdue"),
        ("today", "due_today"),
        ("later", "upcoming"),
    ]


def test_recent_activity_is_the_latest_ten(client):
    deal = add(client)
    for number in range(12):
        activity = {"type": "note", "description": str(number), "deal_id": deal}
        client.post("/api/activities", json=activity)
    recent = client.get("/api/dashboard").json()["recent_activity"]
    assert [entry["description"] for entry in recent] == [
        str(n) for n in range(11, 1, -1)
    ]
