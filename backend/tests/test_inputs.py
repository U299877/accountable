"""F4 to F6, and the limits on each kind of record."""

import pytest

START = {
    "organizations": {"name": "A"},
    "contacts": {"name": "A"},
    "deals": {"name": "A", "value_cents": 0},
}


def send(client, kind, **values):
    return client.post(f"/api/{kind}", json=START[kind] | values)


LIMITS = [
    ("organizations", "name", 200),
    ("organizations", "industry", 200),
    ("organizations", "notes", 10_000),
    ("contacts", "name", 200),
    ("contacts", "phone", 200),
    ("contacts", "job_title", 200),
    ("deals", "name", 200),
]


@pytest.mark.parametrize(("kind", "field", "limit"), LIMITS)
def test_text_limits(client, kind, field, limit):
    accepted = send(client, kind, **{field: f"  {'é' * limit}  "})
    assert (accepted.status_code, accepted.json()[field]) == (201, "é" * limit)
    refused = send(client, kind, **{field: "x" * (limit + 1)})
    assert (refused.status_code, refused.json()["field"]) == (422, field)
    assert f"{limit:,} characters" in refused.json()["message"]


def test_email_and_website_limits(client):
    email = f"{'a' * 488}@example.com"
    assert send(client, "contacts", email=email).json()["email"] == email
    assert send(client, "contacts", email=f"a{email}").json()["field"] == "email"
    website = f"https://example.com/{'a' * 480}"
    assert send(client, "organizations", website=website).json()["website"] == website
    assert (
        send(client, "organizations", website=f"{website}a").json()["field"]
        == "website"
    )
    # Adding https:// mustn't take it over the limit
    assert (
        send(client, "organizations", website=website[8:] + "a").json()["field"]
        == "website"
    )


@pytest.mark.parametrize("kind", START)
@pytest.mark.parametrize("name", ["", "   ", None])
def test_a_name_is_required(client, kind, name):
    response = send(client, kind, name=name)
    assert response.status_code == 422
    assert response.json() == {"message": "Name is required.", "field": "name"}

    added = send(client, kind).json()["id"]
    assert (
        client.patch(f"/api/{kind}/{added}", json={"name": name}).json()["field"]
        == "name"
    )


def test_missing_fields_are_required(client):
    missing = client.post("/api/deals", json={"name": "A"})
    assert missing.json() == {"message": "Value is required.", "field": "value_cents"}


def test_spaces_are_removed_blanks_are_empty_and_names_can_repeat(client):
    for _ in range(2):
        saved = send(client, "contacts", name="  Ada  ", phone="   ", email="").json()
        assert (saved["name"], saved["phone"], saved["email"]) == ("Ada", None, None)


@pytest.mark.parametrize(
    "email",
    [
        "ada",
        "ada@",
        "@example.com",
        "ada@example",
        "a b@example.com",
        "a@b@c.com",
        "a@.com",
    ],
)
def test_bad_emails(client, email):
    response = send(client, "contacts", email=email)
    assert (response.status_code, response.json()["field"]) == (422, "email")


@pytest.mark.parametrize("email", ["ada@example.com", "ada+crm@mail.example.co.uk"])
def test_good_emails(client, email):
    assert send(client, "contacts", email=f" {email} ").json()["email"] == email


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("example.com", "https://example.com"),
        (" www.example.com/a?b=http://c ", "https://www.example.com/a?b=http://c"),
        ("http://example.com", "http://example.com"),
        ("HTTPS://Example.com", "HTTPS://Example.com"),
        ("example.com:8080", "https://example.com:8080"),
        ("  ", None),
    ],
)
def test_good_websites(client, typed, saved):
    assert send(client, "organizations", website=typed).json()["website"] == saved


@pytest.mark.parametrize(
    "website",
    [
        "javascript:alert(1)",
        "javascript://example.com/%0aalert(1)",
        "ftp://example.com",
        "file:///c:/secret.txt",
        "data:text/html,hi",
        "mailto:ada@example.com",
        "ada@example.com",
        "none",
        "https://",
        "exam ple.com",
    ],
)
def test_bad_websites(client, website):
    response = send(client, "organizations", website=website)
    assert (response.status_code, response.json()["field"]) == (422, "website")


@pytest.mark.parametrize("value", [0, 1, 99_999_999_999])
def test_good_values(client, value):
    assert send(client, "deals", value_cents=value).json()["value_cents"] == value


@pytest.mark.parametrize("value", [-1, 100_000_000_000, 10.5, "10", True, None])
def test_bad_values(client, value):
    response = send(client, "deals", value_cents=value)
    assert (response.status_code, response.json()["field"]) == (422, "value_cents")


@pytest.mark.parametrize("probability", [-1, 101, 5.5, "5"])
def test_bad_probabilities(client, probability):
    response = send(client, "deals", probability=probability)
    assert (response.status_code, response.json()["field"]) == (422, "probability")


@pytest.mark.parametrize(
    ("kind", "field", "value"),
    [
        ("contacts", "status", "friend"),
        ("contacts", "status", None),
        ("deals", "stage", "maybe"),
        ("deals", "stage", None),
        ("deals", "close_date", "2027-02-30"),
        ("deals", "last_open_stage", "new"),
        ("contacts", "organization_id", 99),
        ("contacts", "organization_id", 2**70),
        ("deals", "organization_id", 99),
        ("deals", "contact_id", 99),
        ("organizations", "name", "\ud800"),
    ],
)
def test_other_wrong_input_names_the_field(client, kind, field, value):
    record = send(client, kind).json()["id"]
    if isinstance(value, str) and not value.isprintable():
        content = '{"name": "\\ud800"}'
        headers = {"content-type": "application/json"}
        answers = [client.post(f"/api/{kind}", content=content, headers=headers)]
    else:
        answers = [
            send(client, kind, **{field: value}),
            client.patch(f"/api/{kind}/{record}", json={field: value}),
        ]
    for answer in answers:
        assert (answer.status_code, answer.json()["field"]) == (422, field)


def test_a_deal_added_as_won_cannot_close_in_the_future(client):
    assert (
        send(client, "deals", stage="won", close_date="2027-03-11").status_code == 422
    )
    assert (
        send(client, "deals", stage="won", close_date="2027-03-10").status_code == 201
    )


def test_unsafe_text_is_kept_as_it_was_typed(client):
    name = "<script>alert('hi')</script>"
    assert send(client, "organizations", name=name).json()["name"] == name
