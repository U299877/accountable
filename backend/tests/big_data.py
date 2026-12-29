"""The most data one salesperson would have (S5), for the speed tests.

The browser tests run this as a command: python -m tests.big_data
"""

import sys
from datetime import timedelta
from random import Random

from sqlalchemy import Connection, insert

from app import clock
from app.config import DEFAULT_DATABASE, database_path
from app.db import changing, make_engine
from app.seed import replace_everything
from app.services.figures import last_months
from app.stages import CLOSED_STAGES, USUAL_PROBABILITY, Stage
from app.tables import activities, contacts, deals, organizations

RECORDS = 500
ACTIVITIES = 5_000


def fill(connection: Connection) -> None:
    """Fills an empty database. Every deal is on the board, which is the slowest it gets."""
    random = Random(5)
    today, now = clock.today(), clock.now()

    def add(table, rows: list[dict]) -> list[int]:
        return list(connection.scalars(insert(table).returning(table.c.id), rows))

    organization_ids = add(
        organizations,
        [
            {
                "name": f"Organization {n}",
                "industry": random.choice(["Retail", "Energy", "Finance"]),
                "website": f"https://organization-{n}.example.com",
                "notes": "Some notes. " * 20,
            }
            for n in range(RECORDS)
        ],
    )
    contact_ids = add(
        contacts,
        [
            {
                "name": f"Contact {n}",
                "job_title": "Manager",
                "email": f"contact-{n}@example.com",
                "phone": "555-0100",
                "organization_id": random.choice(organization_ids),
                "status": random.choice(["lead", "qualified", "customer"]),
            }
            for n in range(RECORDS)
        ],
    )
    stages = list(Stage)
    deal_rows = []
    for n in range(RECORDS):
        stage = stages[n % len(stages)]
        closed = stage in CLOSED_STAGES
        days = -random.randint(0, 89) if closed else random.randint(-20, 200)
        deal_rows.append(
            {
                "name": f"Deal {n}",
                "organization_id": random.choice(organization_ids),
                "contact_id": random.choice(contact_ids),
                "stage": stage,
                "last_open_stage": Stage.PROPOSAL if closed else stage,
                "position": n // len(stages),
                "value_cents": random.randint(1_000, 100_000) * 100,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": today + timedelta(days=days),
            }
        )
    deal_ids = add(deals, deal_rows)
    first = last_months(today, 12)[0]
    minutes = (today - first).days * 24 * 60
    add(
        activities,
        [
            {
                "type": random.choice(["note", "call", "email"]),
                # The first contact has a very long timeline
                "contact_id": (
                    (contact_ids[0] if n < 1_000 else random.choice(contact_ids))
                    if n % 2
                    else None
                ),
                "deal_id": None if n % 2 else random.choice(deal_ids),
                "description": f"Activity {n}. " + "What was said. " * 8,
                "occurred_at": now - timedelta(minutes=random.randint(0, minutes)),
                "follow_up_date": (
                    today + timedelta(days=random.randint(-30, 60))
                    if n % 10 < 2
                    else None
                ),
                "done": n % 10 == 0,
            }
            for n in range(ACTIVITIES)
        ],
    )


if __name__ == "__main__":
    if database_path() == DEFAULT_DATABASE:
        sys.exit("Set ACCOUNTABLE_DB first: this replaces every record.")
    engine = make_engine(database_path())
    replace_everything(engine, with_sample_data=False)
    with changing(engine) as connection:
        fill(connection)
    engine.dispose()
