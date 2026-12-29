import pytest

from app.errors import RecordNotFound
from app.queries import records
from app.services import deleting
from app.services.deals import move_deal
from app.stages import Stage
from app.tables import activities, contacts
from tests.helpers import deal, new_contact, new_deal, new_note, new_organization


@pytest.fixture
def linked(connection):
    """Acme with two contacts and three deals, two of them Ada's, and activities on both."""
    acme, other = new_organization(connection), new_organization(connection, "Other")
    ada = new_contact(connection, organization_id=acme)
    new_contact(connection, "Grace", organization_id=acme)
    outsider = new_contact(connection, "Edsger", organization_id=other)
    deals = [
        new_deal(connection, organization_id=acme, contact_id=contact)
        for contact in (ada, ada, None)
    ]
    for owner in ({"contact_id": ada}, {"contact_id": ada}, {"contact_id": outsider}):
        new_note(connection, **owner)
    new_note(connection, deal_id=deals[0])
    move_deal(connection, deals[0], Stage.PROPOSAL, None)
    return {"acme": acme, "ada": ada, "deal": deals[0], "deals": deals}


def test_the_counts_for_each_kind_of_record(connection, linked):
    organization = deleting.organization_links(connection, linked["acme"])
    assert organization == {"contacts": 2, "deals": 3}
    # Only what was logged on Ada, not on Ada's deals
    assert deleting.contact_links(connection, linked["ada"]) == {
        "deals": 2,
        "activities": 2,
    }
    # The stage change isn't counted as a logged activity
    assert deleting.deal_links(connection, linked["deal"]) == {"activities": 1}


def test_the_counts_with_no_links(connection):
    assert deleting.organization_links(connection, new_organization(connection)) == {
        "contacts": 0,
        "deals": 0,
    }
    assert deleting.contact_links(connection, new_contact(connection)) == {
        "deals": 0,
        "activities": 0,
    }
    assert deleting.deal_links(connection, new_deal(connection)) == {"activities": 0}


def test_deleting_an_organization_keeps_its_contacts_and_deals(connection, linked):
    deleting.delete_organization(connection, linked["acme"])
    assert records.get(connection, contacts, linked["ada"])["organization_id"] is None
    for deal_id in linked["deals"]:
        assert deal(connection, deal_id)["organization_id"] is None
    assert deal(connection, linked["deal"])["contact_id"] == linked["ada"]
    assert records.count(connection, contacts) == 3
    assert records.count(connection, activities) == 5


def test_deleting_a_contact_keeps_deals_and_deletes_only_their_activities(
    connection, linked
):
    deleting.delete_contact(connection, linked["ada"])
    saved = deal(connection, linked["deal"])
    assert (saved["contact_id"], saved["organization_id"]) == (None, linked["acme"])
    assert (
        records.count(connection, activities, activities.c.contact_id == linked["ada"])
        == 0
    )
    # The deal's note and stage change, and the other contact's note
    assert records.count(connection, activities) == 3


def test_deleting_a_deal_deletes_its_activities_and_history(connection, linked):
    deleting.delete_deal(connection, linked["deal"])
    assert records.count(connection, activities) == 3
    assert records.count(connection, contacts) == 3
    assert deleting.contact_links(connection, linked["ada"]) == {
        "deals": 1,
        "activities": 2,
    }


@pytest.mark.parametrize(
    "delete",
    [deleting.delete_organization, deleting.delete_contact, deleting.delete_deal],
)
def test_deleting_what_does_not_exist_is_not_found(connection, delete):
    with pytest.raises(RecordNotFound):
        delete(connection, 99)
