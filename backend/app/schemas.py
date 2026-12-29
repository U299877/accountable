"""What each address accepts and returns, with the checks on what's typed.

A message for each kind of mistake is in app/problems.py.
"""

import re
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    HttpUrl,
    PlainSerializer,
    StringConstraints,
    ValidationError,
)

from app.stages import Stage

# What's typed


def _blank_is_none(value: object) -> object:
    return None if isinstance(value, str) and not value.strip() else value


def _check_email(value: str) -> str:
    if not re.fullmatch(r"[^@\s]+@[^@\s.]+(\.[^@\s.]+)+", value):
        raise ValueError
    return value


def _complete_website(value: str) -> str:
    """Adds https:// if there's no scheme, and accepts only http and https addresses."""
    if not re.match(r"[a-z][a-z0-9+.-]*://", value, re.IGNORECASE):
        value = f"https://{value}"
    try:
        url = HttpUrl(value)
    except ValidationError:
        raise ValueError from None
    named = "." in (url.host or "").strip(".")
    if (
        not named
        or url.username
        or url.password
        or re.search(r"\s", value)
        or len(value) > 500
    ):
        raise ValueError
    return value


def _text(max_length: int, min_length: int = 0) -> StringConstraints:
    return StringConstraints(
        strip_whitespace=True, min_length=min_length, max_length=max_length
    )


# Python lists a type's checks from the inside out, so blank text becomes None first.
Name = Annotated[str, _text(200, 1)]
ShortText = Annotated[
    Annotated[str, _text(200)] | None, BeforeValidator(_blank_is_none)
]
Notes = Annotated[Annotated[str, _text(10_000)] | None, BeforeValidator(_blank_is_none)]
Description = Annotated[str, _text(10_000, 1)]
Email = Annotated[
    Annotated[str, _text(500), AfterValidator(_check_email)] | None,
    BeforeValidator(_blank_is_none),
]
Website = Annotated[
    Annotated[str, _text(500), AfterValidator(_complete_website)] | None,
    BeforeValidator(_blank_is_none),
]
RecordId = Annotated[int, Field(strict=True, ge=1, le=2**31 - 1)]
ValueCents = Annotated[int, Field(strict=True, ge=0, le=99_999_999_999)]
Probability = Annotated[int, Field(strict=True, ge=0, le=100)]
Status = Literal["lead", "qualified", "customer"]
LoggedType = Literal["note", "call", "email"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")

    def sent(self) -> dict:
        """Only the fields that were sent."""
        return self.model_dump(exclude_unset=True)


# In the classes for changes, this default only means the field wasn't sent. Sending null for
# a field that must have a value is refused, because defaults aren't checked but input is.
NOT_SENT: Any = None


class OrganizationChanges(Input):
    name: Name = NOT_SENT
    website: Website = None
    industry: ShortText = None
    notes: Notes = None


class NewOrganization(OrganizationChanges):
    name: Name


class ContactChanges(Input):
    name: Name = NOT_SENT
    email: Email = None
    phone: ShortText = None
    job_title: ShortText = None
    organization_id: RecordId | None = None
    status: Status = NOT_SENT


class NewContact(ContactChanges):
    name: Name


class _DealFields(Input):
    name: Name = NOT_SENT
    value_cents: ValueCents = NOT_SENT
    organization_id: RecordId | None = None
    contact_id: RecordId | None = None
    stage: Stage = NOT_SENT
    close_date: date | None = None


class DealChanges(_DealFields):
    probability: Probability = NOT_SENT


class NewDeal(_DealFields):
    name: Name
    value_cents: ValueCents
    # Left blank, a new deal takes its stage's usual probability.
    probability: Probability | None = None


class Move(Input):
    stage: Stage
    before_id: RecordId | None


class ActivityChanges(Input):
    type: LoggedType = NOT_SENT
    description: Description = NOT_SENT
    occurred_at: AwareDatetime = NOT_SENT
    follow_up_date: date | None = None
    done: bool = NOT_SENT


class NewActivity(ActivityChanges):
    type: LoggedType
    description: Description
    contact_id: RecordId | None = None
    deal_id: RecordId | None = None


# What's returned. Money is in cents. Expected revenue can include parts of a cent, so
# that nothing is rounded before it's added up.

Cents = Annotated[Decimal, PlainSerializer(float, return_type=float)]


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value_cents: int


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value_cents: int
    probability: int
    expected_cents: Cents
    close_date: date | None
    late: bool


class Entry(BaseModel):
    """Something in a timeline: a logged activity or a change of stage."""

    id: int
    type: Literal["note", "call", "email", "stage_change"]
    description: str
    occurred_at: datetime
    from_stage: Stage | None
    to_stage: Stage | None
    follow_up_date: date | None
    done: bool
    follow_up_state: Literal["upcoming", "due_today", "overdue", "done"] | None
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None


# `links` holds the numbers for the delete confirmation.


class OrganizationLinks(BaseModel):
    contacts: int
    deals: int


class ContactLinks(BaseModel):
    deals: int
    activities: int


class DealLinks(BaseModel):
    activities: int


class OrganizationDetails(Organization):
    contacts: list[Contact]
    deals: list[Deal]
    won_value_cents: int
    links: OrganizationLinks


class ContactDetails(Contact):
    deals: list[Deal]
    links: ContactLinks


class DealDetails(Deal):
    links: DealLinks


class Totals(BaseModel):
    count: int
    value_cents: int
    expected_cents: Cents


class StageTotals(Totals):
    stage: Stage


class PipelineColumn(StageTotals):
    deals: list[Deal]


class Pipeline(BaseModel):
    columns: list[PipelineColumn]
    open: Totals
    closed_days: int


class Month(BaseModel):
    month: date
    count: int
    value_cents: int


class FunnelStep(BaseModel):
    stage: Stage
    count: int
    value_cents: int


class Dashboard(BaseModel):
    today: date
    won_this_month: Month
    open: Totals
    won_by_month: list[Month]
    open_by_stage: list[StageTotals]
    funnel: list[FunnelStep]
    follow_ups: list[Entry]
    recent_activity: list[Entry]
