"""The database connection each route is given."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Path, Request
from sqlalchemy import Connection

from app import db


def _reading(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.connect() as connection:
        yield connection


def _changing(request: Request) -> Iterator[Connection]:
    with db.changing(request.app.state.engine) as connection:
        yield connection


# The function scope saves the change before the answer is sent. FastAPI's default scope
# would answer first, so the app could say something was saved when it wasn't.
Reading = Annotated[Connection, Depends(_reading, scope="function")]
Changing = Annotated[Connection, Depends(_changing, scope="function")]

RecordPath = Annotated[int, Path(ge=1, le=2**31 - 1)]
