"""S5: with the most data one salesperson would have, every answer takes under 200 ms."""

from statistics import median
from time import perf_counter

import pytest

from app.db import changing
from tests.big_data import ACTIVITIES, RECORDS, fill

LIMIT_MS = 200


@pytest.fixture
def full(client, engine):
    with changing(engine) as connection:
        fill(connection)
    return client


def test_every_answer_is_quick_with_the_most_data(full):
    listed = {
        kind: full.get(f"/api/{kind}").json()
        for kind in ("organizations", "contacts", "deals")
    }
    assert {len(rows) for rows in listed.values()} == {RECORDS}
    organization, contact, deal = (rows[0]["id"] for rows in listed.values())
    busy = min(row["id"] for row in listed["contacts"])
    assert len(full.get(f"/api/contacts/{busy}/timeline").json()) >= ACTIVITIES / 10

    note = {"type": "note", "description": "Hello", "contact_id": contact}
    entry = full.post("/api/activities", json=note).json()["id"]
    top = {"stage": "won", "before_id": None}
    requests = {
        **{f"GET /{kind}": ("GET", f"/{kind}", None) for kind in listed},
        "GET /pipeline": ("GET", "/pipeline", None),
        "GET /dashboard": ("GET", "/dashboard", None),
        "GET an organization": ("GET", f"/organizations/{organization}", None),
        "GET a contact": ("GET", f"/contacts/{contact}", None),
        "GET a deal": ("GET", f"/deals/{deal}", None),
        "GET the longest timeline": ("GET", f"/contacts/{busy}/timeline", None),
        "GET a deal's timeline": ("GET", f"/deals/{deal}/timeline", None),
        "POST a deal": ("POST", "/deals", {"name": "New", "value_cents": 1}),
        "PATCH a contact": ("PATCH", f"/contacts/{contact}", {"name": "Changed"}),
        "PATCH an activity": (
            "PATCH",
            f"/activities/{entry}",
            {"description": "Changed"},
        ),
        "POST an activity": ("POST", "/activities", note),
        "Move a deal": ("POST", f"/deals/{deal}/move", top),
    }
    times = {}
    for name, (method, address, body) in requests.items():
        taken = []
        for _ in range(5):
            start = perf_counter()
            response = full.request(method, f"/api{address}", json=body)
            taken.append((perf_counter() - start) * 1000)
            assert response.is_success, response.json()
        # The middle one, so that one slow moment on the computer can't fail the test
        times[name] = round(median(taken))
    print(times)
    assert {name: ms for name, ms in times.items() if ms >= LIMIT_MS} == {}
