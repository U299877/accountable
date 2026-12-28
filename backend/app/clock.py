"""The one source of the date and time. Tests replace `now`, and everything follows.

Call these as `clock.now()` and `clock.today()`, so that replacing `now` works.
"""

from datetime import UTC, date, datetime


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    """Today on this computer, in its own time zone."""
    return now().astimezone().date()
