"""A1 to A6: logging, editing and deleting activities, and timelines."""

from datetime import timedelta

import pytest

from app import clock
from app.services.figures import follow_up_state
from tests.conftest import TODAY


@pytest.fixture
def ada(client):
    return client.post("/api/contacts", json={"name": "Ada"}).json()["id"]


@pytest.fixture
def deal(client, ada):
    values = {"name": "Refit", "value_cents": 100, "contact_id": ada}
    return client.post("/api/deals", json=values).json()["id"]


def ago(**time):
    return (clock.now() - timedelta(**time)).isoformat()


def log(client, **values):
    return client.post(
        "/api/activities", json={"type": "note", "description": "Hi"} | values
    )


def descriptions(client, address):
    return [
        entry["description"] for entry in client.get(f"/api/{address}/timeline").json()
    ]


def test_an_activity_starts_as_now_and_not_done(client, ada):
    entry = log(client, contact_id=ada).json()
    assert entry["occurred_at"] == clock.now().isoformat().replace("+00:00", "Z")
    assert (entry["done"], entry["follow_up_date"], entry["follow_up_state"]) == (
        False,
        None,
        None,
    )
    assert (entry["contact_name"], entry["deal_id"]) == ("Ada", None)


def test_an_activity_belongs_to_exactly_one_record(client, ada, deal):
    assert log(client).status_code == 422
    assert log(client, contact_id=ada, deal_id=deal).status_code == 422
    assert log(client, contact_id=99).json()["field"] == "contact_id"
    entry = log(client, contact_id=ada).json()["id"]
    assert (
        client.patch(f"/api/activities/{entry}", json={"deal_id": deal}).status_code
        == 422
    )


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("type", "stage_change"),
        ("type", None),
        ("description", "  "),
        ("description", "x" * 10_001),
        ("occurred_at", "2027-03-10T12:00:00"),
        ("occurred_at", "yesterday"),
        ("follow_up_date", "soon"),
        ("done", True),
    ],
)
def test_wrong_input_names_the_field(client, ada, field, value):
    added = log(client, contact_id=ada).json()["id"]
    answers = [
        log(client, contact_id=ada, **{field: value}),
        client.patch(f"/api/activities/{added}", json={field: value}),
    ]
    for answer in answers:
        assert (answer.status_code, answer.json()["field"]) == (422, field)


def test_an_activity_cannot_happen_in_the_future(client, ada):
    entry = log(client, contact_id=ada, occurred_at=ago(minutes=0)).json()["id"]
    assert (
        log(client, contact_id=ada, occurred_at=ago(minutes=-1)).json()["field"]
        == "occurred_at"
    )
    late = client.patch(
        f"/api/activities/{entry}", json={"occurred_at": ago(minutes=-1)}
    )
    assert late.json()["field"] == "occurred_at"


def test_editing_and_deleting(client, ada):
    entry = log(client, contact_id=ada).json()["id"]
    changes = {
        "type": "call",
        "description": "Rang",
        "follow_up_date": str(TODAY),
        "done": True,
    }
    changed = client.patch(f"/api/activities/{entry}", json=changes).json()
    assert changed.items() >= changes.items()
    assert changed["follow_up_state"] == "done"
    assert client.delete(f"/api/activities/{entry}").status_code == 204
    assert descriptions(client, f"contacts/{ada}") == []
    assert client.delete(f"/api/activities/{entry}").status_code == 404


def test_a5_done_can_be_undone_and_goes_with_the_date(client, ada):
    entry = log(client, contact_id=ada, follow_up_date=str(TODAY), done=True).json()[
        "id"
    ]
    address = f"/api/activities/{entry}"
    assert (
        client.patch(address, json={"done": False}).json()["follow_up_state"]
        == "due_today"
    )
    client.patch(address, json={"done": True})
    cleared = client.patch(address, json={"follow_up_date": None}).json()
    assert (cleared["done"], cleared["follow_up_state"]) == (False, None)


@pytest.mark.parametrize(
    ("days", "done", "state"),
    [
        (-1, False, "overdue"),
        (0, False, "due_today"),
        (1, False, "upcoming"),
        (-1, True, "done"),
        (1, True, "done"),
        (None, False, None),
    ],
)
def test_a_follow_up_is_overdue_from_the_day_after(days, done, state):
    day = None if days is None else TODAY + timedelta(days=days)
    assert follow_up_state(day, done, TODAY) == state


def test_a2_a_timeline_is_newest_first_by_when_things_happened(client, ada):
    for text, hours in (("middle", 2), ("oldest", 3), ("newest", 1)):
        log(client, contact_id=ada, description=text, occurred_at=ago(hours=hours))
    # At the same moment, the last one logged is first
    log(client, contact_id=ada, description="newer still", occurred_at=ago(hours=1))
    assert descriptions(client, f"contacts/{ada}") == [
        "newer still",
        "newest",
        "middle",
        "oldest",
    ]


def test_a3_a_contacts_timeline_includes_their_deals_entries(client, ada, deal):
    log(client, contact_id=ada, description="On Ada", occurred_at=ago(hours=2))
    log(client, deal_id=deal, description="On the deal", occurred_at=ago(hours=1))
    client.patch(f"/api/deals/{deal}", json={"stage": "proposal"})
    assert descriptions(client, f"contacts/{ada}") == [
        "Moved from New to Proposal",
        "On the deal",
        "On Ada",
    ]
    names = [e["deal_name"] for e in client.get(f"/api/contacts/{ada}/timeline").json()]
    assert names == ["Refit", "Refit", None]
    assert len(descriptions(client, f"deals/{deal}")) == 2

    # They follow the deal to its new main contact
    client.patch(f"/api/deals/{deal}", json={"contact_id": None})
    assert descriptions(client, f"contacts/{ada}") == ["On Ada"]


def test_stage_entries_cannot_be_edited_or_deleted(client, deal):
    client.patch(f"/api/deals/{deal}", json={"stage": "won"})
    entry = client.get(f"/api/deals/{deal}/timeline").json()[0]
    assert (entry["type"], entry["from_stage"], entry["to_stage"]) == (
        "stage_change",
        "new",
        "won",
    )
    address = f"/api/activities/{entry['id']}"
    assert client.patch(address, json={"description": "No"}).status_code == 409
    assert client.delete(address).status_code == 409
    assert descriptions(client, f"deals/{deal}") == ["Moved from New to Won"]
