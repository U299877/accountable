"""Every address: what it returns, what it saves, and the shape of its errors."""

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app
from app.routes import overviews
from tests.conftest import TODAY

KINDS = ["organizations", "contacts", "deals"]


def add(client, kind, **values):
    if kind == "deals":
        values = {"value_cents": 10_000} | values
    response = client.post(f"/api/{kind}", json={"name": "Test"} | values)
    assert response.status_code == 201, response.json()
    return response.json()


@pytest.mark.parametrize("kind", KINDS)
def test_add_read_change_and_delete(client, kind):
    added = add(client, kind, name="First")
    address = f"/api/{kind}/{added['id']}"
    assert client.get(address).json() == added

    changed = client.patch(address, json={"name": "Second"})
    assert (changed.status_code, changed.json()) == (200, added | {"name": "Second"})
    assert [row["name"] for row in client.get(f"/api/{kind}").json()] == ["Second"]

    deleted = client.delete(address)
    assert (deleted.status_code, deleted.content) == (204, b"")
    assert client.get(address).status_code == 404
    assert client.get(f"/api/{kind}").json() == []


def test_every_record_field_is_saved_and_only_sent_ones_change(client):
    acme = add(
        client, "organizations", website="https://acme.example.com", industry="Tools"
    )
    client.patch(f"/api/organizations/{acme['id']}", json={"notes": "Hello"})
    saved = client.get(f"/api/organizations/{acme['id']}").json()
    assert (saved["website"], saved["industry"], saved["notes"]) == (
        "https://acme.example.com",
        "Tools",
        "Hello",
    )

    values = {
        "email": "ada@example.com",
        "phone": "555-0100",
        "job_title": "Boss",
        "organization_id": acme["id"],
        "status": "qualified",
    }
    ada = add(client, "contacts", **values)
    assert ada.items() >= values.items()
    assert ada["organization_name"] == "Test"
    cleared = client.patch(
        f"/api/contacts/{ada['id']}", json={"organization_id": None}
    ).json()
    assert (cleared["organization_id"], cleared["organization_name"]) == (None, None)
    assert cleared["email"] == "ada@example.com"

    values = {
        "organization_id": acme["id"],
        "contact_id": ada["id"],
        "stage": "proposal",
        "probability": 40,
        "close_date": "2027-05-01",
    }
    deal = add(client, "deals", **values)
    assert deal.items() >= values.items()
    assert (deal["organization_name"], deal["contact_name"]) == ("Test", "Test")
    assert (deal["expected_cents"], deal["late"]) == (4000, False)


def test_starting_values(client):
    assert add(client, "contacts")["status"] == "lead"
    deal = add(client, "deals", probability=None, close_date=None)
    assert (deal["stage"], deal["probability"], deal["close_date"]) == ("new", 5, None)


def test_the_organization_table_counts_only_open_deals(client):
    acme = add(client, "organizations", name="Acme")["id"]
    add(client, "organizations", name="Zero")
    for _ in range(3):
        add(client, "contacts", organization_id=acme)
    for stage, value in (
        ("new", 100),
        ("proposal", 20),
        ("won", 3),
        ("won", 4),
        ("lost", 5),
    ):
        add(client, "deals", organization_id=acme, stage=stage, value_cents=value)

    rows = client.get("/api/organizations").json()
    columns = ("name", "contact_count", "open_deal_count", "open_value_cents")
    assert [tuple(row[column] for column in columns) for row in rows] == [
        ("Acme", 3, 2, 120),
        ("Zero", 0, 0, 0),
    ]
    page = client.get(f"/api/organizations/{acme}").json()
    assert (len(page["contacts"]), len(page["deals"]), page["won_value_cents"]) == (
        3,
        5,
        7,
    )
    assert page["links"] == {"contacts": 3, "deals": 5}


def test_a_contact_page_has_its_deals_and_delete_counts(client):
    ada, other = add(client, "contacts")["id"], add(client, "contacts")["id"]
    deal = add(client, "deals", contact_id=ada)["id"]
    add(client, "deals", contact_id=other)
    for owner in ({"contact_id": ada}, {"contact_id": ada}, {"deal_id": deal}):
        client.post(
            "/api/activities", json={"type": "note", "description": "Hi"} | owner
        )
    page = client.get(f"/api/contacts/{ada}").json()
    assert [row["id"] for row in page["deals"]] == [deal]
    assert page["links"] == {"deals": 1, "activities": 2}
    assert client.get(f"/api/deals/{deal}").json()["links"] == {"activities": 1}


def test_late_deals_are_marked(client):
    for days in (-1, 0):
        add(client, "deals", close_date=str(TODAY + timedelta(days=days)))
    assert [deal["late"] for deal in client.get("/api/deals").json()] == [True, False]


def test_moving_a_deal(client):
    first = add(client, "deals", name="First", stage="proposal")["id"]
    deal = add(client, "deals", name="Moved", close_date="2027-05-01")["id"]
    move = client.post(
        f"/api/deals/{deal}/move", json={"stage": "proposal", "before_id": first}
    )
    assert (move.status_code, move.json()["stage"], move.json()["probability"]) == (
        200,
        "proposal",
        35,
    )
    proposal = client.get("/api/pipeline").json()["columns"][2]
    assert [card["name"] for card in proposal["deals"]] == ["Moved", "First"]

    clash = client.post(
        f"/api/deals/{first}/move", json={"stage": "won", "before_id": deal}
    )
    assert clash.status_code == 409
    assert clash.json()["field"] is None
    assert client.get(f"/api/deals/{first}").json()["stage"] == "proposal"


def test_changing_a_stage_by_form_follows_the_rules(client):
    ada = add(client, "contacts")["id"]
    deal = add(client, "deals", contact_id=ada)["id"]
    won = client.patch(f"/api/deals/{deal}", json={"stage": "won"}).json()
    assert (won["probability"], won["close_date"]) == (100, str(TODAY))
    assert client.get(f"/api/contacts/{ada}").json()["status"] == "customer"
    refused = client.patch(f"/api/deals/{deal}", json={"close_date": "2027-03-11"})
    assert (refused.status_code, refused.json()["field"]) == (422, "close_date")


@pytest.mark.parametrize("record_id", ["99", "0", "-1", "abc", "99999999999999999999"])
@pytest.mark.parametrize("kind", KINDS)
def test_a_record_that_does_not_exist_is_not_found(client, kind, record_id):
    address = f"/api/{kind}/{record_id}"
    answers = [
        client.get(address),
        client.patch(address, json={}),
        client.delete(address),
    ]
    if kind != "organizations":
        answers.append(client.get(f"{address}/timeline"))
    if kind == "deals":
        answers.append(
            client.post(f"{address}/move", json={"stage": "won", "before_id": None})
        )
    for answer in answers:
        assert answer.status_code == 404
        assert answer.json() == {
            "message": "That doesn't exist. It may have been deleted.",
            "field": None,
        }


def test_unknown_addresses_have_the_same_shape(client):
    assert client.get("/api/nothing").json().keys() == {"message", "field"}
    wrong_method = client.delete("/api/deals")
    assert (wrong_method.status_code, wrong_method.json()["field"]) == (405, None)


def test_a_change_is_saved_before_the_answer_is_sent(client, monkeypatch):
    """G3: if the save itself fails, the answer must not say that it worked."""
    original = db.changing

    def failing(engine):
        with original(engine) as connection:
            yield connection
            raise RuntimeError("disk full at C:/secret")

    from contextlib import contextmanager

    monkeypatch.setattr(db, "changing", contextmanager(failing))
    with TestClient(
        app, base_url="http://localhost", raise_server_exceptions=False
    ) as quiet:
        response = quiet.post("/api/organizations", json={"name": "Lost"})
        assert response.status_code == 500
        assert "secret" not in response.text
        assert response.json().keys() == {"message", "field"}
        assert quiet.get("/api/organizations").json() == []


def test_unexpected_errors_hide_their_details(engine, monkeypatch):
    def fail(_connection):
        raise RuntimeError("secret detail")

    monkeypatch.setattr(overviews.views, "dashboard", fail)
    with TestClient(
        app, base_url="http://localhost", raise_server_exceptions=False
    ) as quiet:
        response = quiet.get("/api/dashboard")
    assert response.status_code == 500
    assert "secret" not in response.text


def test_changes_survive_a_restart(client, engine):
    add(client, "organizations", name="Still here")
    with TestClient(app, base_url="http://localhost") as restarted:
        rows = restarted.get("/api/organizations").json()
    assert [row["name"] for row in rows] == ["Still here"]


@pytest.mark.parametrize(
    "kind", ["text/plain", "application/x-www-form-urlencoded", None]
)
def test_changes_must_be_json(client, kind):
    headers = {"content-type": kind} if kind else {}
    response = client.post(
        "/api/organizations", content='{"name": "Sneaky"}', headers=headers
    )
    assert response.status_code == 415
    assert client.get("/api/organizations").json() == []


def test_a_broken_request_is_refused(client):
    for content in ("{", "[]", '"text"', "null", ""):
        response = client.post(
            "/api/organizations",
            content=content,
            headers={"content-type": "application/json"},
        )
        assert response.status_code == 422
        assert response.json()["field"] is None
