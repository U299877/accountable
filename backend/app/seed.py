"""Sample data, and the commands that replace or remove every record.

Run with: npm run seed, or npm run seed:empty
"""

import argparse
import sys
from collections import defaultdict
from datetime import UTC, date, datetime, time, timedelta
from random import Random

from sqlalchemy import Connection, Engine, Table, delete, insert
from sqlalchemy.exc import OperationalError

from app import clock, sample_data
from app.config import database_path
from app.db import changing, is_new, make_engine, migrate
from app.queries import records
from app.services.figures import last_months
from app.stages import CLOSED_STAGES, OPEN_STAGES, USUAL_PROBABILITY, Stage
from app.tables import activities, contacts, deals, organizations

ACTIVITIES = 200


def prepare(engine: Engine) -> None:
    """Gets the database ready when the app starts. Only a new one gets the sample data."""
    with engine.begin() as connection:
        new = is_new(connection)
        migrate(connection)
        if new:
            fill(connection)


def replace_everything(engine: Engine, with_sample_data: bool) -> None:
    """Removes every record, all at once or not at all, even while the app is running."""
    with engine.connect() as connection:
        new = is_new(connection)
    with engine.begin() if new else changing(engine) as connection:
        migrate(connection)
        for table in (activities, deals, contacts, organizations):
            connection.execute(delete(table))
        if with_sample_data:
            fill(connection)


def fill(connection: Connection) -> None:
    """Adds the sample data. It's the same each time, apart from the dates."""
    _SampleData(connection).add()


class _SampleData:
    def __init__(self, connection: Connection):
        self.connection = connection
        self.now = clock.now()
        self.today = clock.today()
        self.random = Random(2027)
        self.organization_ids: dict[str, int] = {}
        self.contact_ids: dict[str, int] = {}
        self.contacts_at: dict[str | None, list[str]] = defaultdict(list)
        # What each deal needs for its activities: ID, contact, and first and last day
        self.deals: dict[str, tuple[int, str, date, date]] = {}
        self.deals_added: dict[str, int] = defaultdict(int)
        self.places: dict[Stage, int] = defaultdict(int)
        self.entries: list[dict] = []

    def add(self) -> None:
        self._add_organizations()
        self._add_contacts()
        self._add_deals()
        self._add_activities()
        # In the order they happened, so later entries have later IDs
        self.entries.sort(key=lambda entry: entry["occurred_at"])
        self.connection.execute(insert(activities), self.entries)

    def _moment(self, day: date, hour: int | None = None) -> datetime:
        """A time in working hours on a day, but never later than now."""
        hour = self.random.randint(9, 16) if hour is None else hour
        local = datetime.combine(day, time(hour, self.random.randrange(0, 60, 5)))
        return min(local.astimezone(UTC), self.now)

    def _day(self, days: int) -> date:
        return self.today + timedelta(days=days)

    def _insert(self, table: Table, added: datetime, values: dict) -> int:
        return records.add(
            self.connection, table, values | {"created_at": added, "updated_at": added}
        )

    def _add_organizations(self) -> None:
        for name, industry, notes in sample_data.ORGANIZATIONS:
            self.organization_ids[name] = self._insert(
                organizations,
                self._moment(self._day(-480)),
                {
                    "name": name,
                    "website": f"https://{_web_name(name)}.example.com",
                    "industry": industry,
                    "notes": notes,
                },
            )

    def _add_contacts(self) -> None:
        for number, (name, job_title, organization, status) in enumerate(
            sample_data.CONTACTS
        ):
            place = f"{_web_name(organization)}." if organization else ""
            self.contacts_at[organization].append(name)
            self.contact_ids[name] = self._insert(
                contacts,
                self._moment(self._day(-470)),
                {
                    "name": name,
                    "email": f"{name.lower().replace(' ', '.')}@{place}example.com",
                    # Numbers from 555-0100 to 555-0199 are kept for fiction.
                    "phone": f"({206 + number % 5 * 101}) 555-01{number:02}",
                    "job_title": job_title,
                    "organization_id": organization
                    and self.organization_ids[organization],
                    "status": status,
                },
            )

    def _add_deals(self) -> None:
        for (
            name,
            organization,
            stage,
            value,
            close,
            probability,
            age,
        ) in sample_data.OPEN_DEALS:
            path = OPEN_STAGES[: OPEN_STAGES.index(Stage(stage)) + 1]
            close_date = None if close is None else self._day(close)
            self._add_deal(
                name,
                organization,
                value,
                path,
                self._day(-age),
                close_date,
                probability,
            )

        months = last_months(self.today, 12)[::-1]
        closed = [
            (name, organization, value, months[ago], (*OPEN_STAGES, Stage.WON))
            for name, organization, value, ago in sample_data.WON_DEALS
        ] + [
            (
                name,
                organization,
                value,
                months[ago],
                (*OPEN_STAGES[: OPEN_STAGES.index(Stage(last)) + 1], Stage.LOST),
            )
            for name, organization, value, ago, last in sample_data.LOST_DEALS
        ]
        dated = [
            (self._day_in(month), (name, organization, value, path))
            for name, organization, value, month, path in closed
        ]
        # The latest is at the top of its column
        for close_date, (name, organization, value, path) in sorted(
            dated, reverse=True
        ):
            added = close_date - timedelta(days=self.random.randint(30, 80))
            self._add_deal(name, organization, value, path, added, close_date)

    def _day_in(self, month: date) -> date:
        """A day in a month, but not after today."""
        last = min(
            self.today, (month + timedelta(days=31)).replace(day=1) - timedelta(days=1)
        )
        return month + timedelta(days=self.random.randint(0, (last - month).days))

    def _add_deal(
        self,
        name: str,
        organization: str,
        value: float,
        path: tuple[Stage, ...],
        added: date,
        close_date: date | None,
        probability: int | None = None,
    ) -> None:
        stage = path[-1]
        closed = stage in CLOSED_STAGES
        # An organization's first two contacts take turns
        people = self.contacts_at[organization][:2]
        contact = people[self.deals_added[organization] % len(people)]
        self.deals_added[organization] += 1

        # Its changes of stage are spread evenly over its life so far. A closed deal's
        # last one is on its close date.
        end = close_date if closed and close_date else self.today
        gaps = len(path) - 1 if closed else len(path)
        moments = [
            self._moment(added + (end - added) * number // gaps)
            for number in range(len(path))
        ]
        deal_id = self._insert(
            deals,
            moments[0],
            {
                "name": name,
                "organization_id": self.organization_ids[organization],
                "contact_id": self.contact_ids[contact],
                "stage": stage,
                "last_open_stage": path[-2] if closed else stage,
                "position": self.places[stage],
                "value_cents": round(value * 100),
                "probability": (
                    USUAL_PROBABILITY[stage] if probability is None else probability
                ),
                "close_date": close_date,
            },
        )
        self.places[stage] += 1
        self.deals[name] = (deal_id, contact, added, end)
        if stage == Stage.WON:
            records.change(
                self.connection,
                contacts,
                self.contact_ids[contact],
                {"status": "customer"},
            )
        for old, new, moment in zip(path, path[1:], moments[1:], strict=False):
            self._add_entry(
                "stage_change",
                f"Moved from {old.label} to {new.label}",
                moment,
                deal_id=deal_id,
                from_stage=old,
                to_stage=new,
            )

    def _add_entry(
        self, kind: str, description: str, moment: datetime, **values
    ) -> None:
        blank = dict.fromkeys(
            ("contact_id", "deal_id", "from_stage", "to_stage", "follow_up_date")
        )
        entry = {
            "type": kind,
            "description": description,
            "occurred_at": moment,
            "done": False,
        }
        self.entries.append(
            blank | entry | {"created_at": moment, "updated_at": moment} | values
        )

    def _add_activities(self) -> None:
        for kind, owner, description, day, follow_up, done in sample_data.HAND_WRITTEN:
            deal = self.deals.get(owner)
            self._add_entry(
                kind,
                description,
                self._moment(self._day(day)),
                **(
                    {"deal_id": deal[0]}
                    if deal
                    else {"contact_id": self.contact_ids[owner]}
                ),
                follow_up_date=None if follow_up is None else self._day(follow_up),
                done=done,
            )

        # The rest are shared out evenly. Nobody's timeline says the same thing twice.
        owners = [
            (contact, {"deal_id": deal_id}, first, last)
            for deal_id, contact, first, last in self.deals.values()
        ] + [
            (name, {"contact_id": contact_id}, self._day(-300), self.today)
            for name, contact_id in self.contact_ids.items()
        ]
        used: dict[str, set[str]] = defaultdict(set)
        kinds = list(sample_data.EVERYDAY)
        for number in range(ACTIVITIES - len(sample_data.HAND_WRITTEN)):
            person, owner, first, last = owners[number % len(owners)]
            kind = kinds[number % len(kinds)]
            choices = [
                text for text in sample_data.EVERYDAY[kind] if text not in used[person]
            ]
            description = self.random.choice(choices)
            used[person].add(description)
            day = first + timedelta(days=self.random.randint(0, (last - first).days))
            self._add_entry(kind, description, self._moment(day), **owner)


def _web_name(name: str) -> str:
    return "-".join(name.lower().replace("&", "and").split())


def _describe_records(connection: Connection) -> str:
    """How many records there are, such as "1 organization, 2 contacts..."."""
    numbers = {"organization": 0, "contact": 0, "deal": 0, "activity": 0}
    if not is_new(connection):
        numbers = {
            "organization": records.count(connection, organizations),
            "contact": records.count(connection, contacts),
            "deal": records.count(connection, deals),
            "activity": records.count(
                connection, activities, activities.c.type != "stage_change"
            ),
        }
    many = {"activity": "activities"}
    words = [
        f"{number:,} {kind if number == 1 else many.get(kind, f'{kind}s')}"
        for kind, number in numbers.items()
    ]
    return f"{', '.join(words[:-1])} and {words[-1]}"


def _agreed(question: str) -> bool:
    try:
        return input(question).strip().lower() in ("y", "yes")
    except (EOFError, KeyboardInterrupt):
        print()
        return False


def main(arguments: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Replace or remove every record.")
    parser.add_argument("--empty", action="store_true", help="leave no records at all")
    parser.add_argument("--yes", action="store_true", help="don't ask first")
    options = parser.parse_args(arguments)

    engine = make_engine(database_path())
    try:
        with engine.connect() as connection:
            existing = _describe_records(connection)
        then = (
            "Nothing will replace them."
            if options.empty
            else "Sample data will replace them."
        )
        print(f"This permanently removes every record: {existing}.\n{then}")
        if not options.yes and not _agreed("Type yes to go ahead: "):
            print("Nothing was changed.")
            return 0
        replace_everything(engine, with_sample_data=not options.empty)
    except OperationalError as error:
        print(f"The database couldn't be used, so nothing was changed: {error.orig}")
        print("If Accountable is busy, wait a moment and try again.")
        return 1
    finally:
        engine.dispose()
    print(
        "Done. "
        + ("There are no records." if options.empty else "The sample data is ready.")
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
