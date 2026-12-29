"""The database tables. A change here needs a migration too: see backend/migrations."""

from datetime import UTC, datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    TypeDecorator,
    false,
)

from app import clock
from app.stages import CLOSED_STAGES, OPEN_STAGES, Stage

CONTACT_STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")


class Moment(TypeDecorator):
    """A date and time, stored in UTC. SQLite drops the time zone, so this puts it back."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("A moment needs a time zone")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        return value and value.replace(tzinfo=UTC)


def _id() -> Column:
    return Column("id", Integer, primary_key=True)


def _link(name: str, target: str, on_delete: str) -> Column:
    return Column(name, ForeignKey(target, ondelete=on_delete), index=True)


def _timestamps() -> list[Column]:
    return [
        Column(name, Moment, nullable=False, default=lambda: clock.now())
        for name in ("created_at", "updated_at")
    ]


metadata = MetaData(
    naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s",
        "pk": "pk_%(table_name)s",
    }
)

# sqlite_autoincrement stops SQLite giving a deleted record's id, and so its address,
# to the next record added. Other databases ignore it.
organizations = Table(
    "organizations",
    metadata,
    _id(),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(200)),
    Column("notes", Text),
    *_timestamps(),
    sqlite_autoincrement=True,
)

contacts = Table(
    "contacts",
    metadata,
    _id(),
    Column("name", String(200), nullable=False),
    Column("email", String(500)),
    Column("phone", String(200)),
    Column("job_title", String(200)),
    _link("organization_id", "organizations.id", "SET NULL"),
    Column("status", String(20), nullable=False, default="lead"),
    *_timestamps(),
    sqlite_autoincrement=True,
)
contacts.append_constraint(
    CheckConstraint(contacts.c.status.in_(CONTACT_STATUSES), name="status")
)

deals = Table(
    "deals",
    metadata,
    _id(),
    Column("name", String(200), nullable=False),
    _link("organization_id", "organizations.id", "SET NULL"),
    _link("contact_id", "contacts.id", "SET NULL"),
    Column("stage", String(20), nullable=False, index=True),
    # The last open stage the deal was in, for the funnel.
    Column("last_open_stage", String(20), nullable=False),
    # The card's place in its column on the board, from 0 at the top.
    Column("position", Integer, nullable=False),
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    *_timestamps(),
    sqlite_autoincrement=True,
)
for _name, _rule in {
    "stage": deals.c.stage.in_([stage.value for stage in Stage]),
    "last_open_stage": deals.c.last_open_stage.in_(
        [stage.value for stage in OPEN_STAGES]
    ),
    "value_cents": deals.c.value_cents >= 0,
    "probability": deals.c.probability.between(0, 100),
    "closed_has_date": deals.c.stage.not_in([stage.value for stage in CLOSED_STAGES])
    | deals.c.close_date.is_not(None),
}.items():
    deals.append_constraint(CheckConstraint(_rule, name=_name))

activities = Table(
    "activities",
    metadata,
    _id(),
    Column("type", String(20), nullable=False),
    _link("contact_id", "contacts.id", "CASCADE"),
    _link("deal_id", "deals.id", "CASCADE"),
    Column("description", Text, nullable=False),
    # Set only on the entries the app adds when a deal changes stage.
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    Column("occurred_at", Moment, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    *_timestamps(),
    sqlite_autoincrement=True,
)
for _name, _rule in {
    "type": activities.c.type.in_(ACTIVITY_TYPES),
    "one_owner": activities.c.contact_id.is_(None) != activities.c.deal_id.is_(None),
    "done_needs_follow_up": activities.c.done.is_(false())
    | activities.c.follow_up_date.is_not(None),
}.items():
    activities.append_constraint(CheckConstraint(_rule, name=_name))
