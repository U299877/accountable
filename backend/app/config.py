"""Settings, read from the environment."""

import os
from pathlib import Path

DEFAULT_DATABASE = Path(__file__).resolve().parents[2] / "data" / "accountable.db"


def database_path() -> Path:
    """The database file. Tests set ACCOUNTABLE_DB so they never touch real data."""
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DATABASE)
