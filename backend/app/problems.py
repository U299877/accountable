"""Turns every error into the same shape: a plain message, and the field it's about if any."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.errors import Conflict, InvalidInput, RecordNotFound

NOT_FOUND = "That doesn't exist. It may have been deleted."

LABELS = {
    "job_title": "Job title",
    "value_cents": "Value",
    "occurred_at": "When it happened",
}

# What to say when a field's value is wrong, beyond being missing or too long.
WRONG = {
    "email": "Enter an email address like name@example.com.",
    "website": "Enter a website like example.com. Only http and https addresses work.",
    "value_cents": "Value must be an amount from $0 to $999,999,999.99.",
    "probability": "Probability must be a whole number from 0 to 100.",
    "close_date": "Enter a real date.",
    "follow_up_date": "Enter a real date.",
    "occurred_at": "Enter a real date and time.",
}


def problem(status: int, message: str, field: str | None = None) -> JSONResponse:
    return JSONResponse({"message": message, "field": field}, status_code=status)


def _describe(error: dict[str, Any]) -> tuple[str, str | None]:
    place = error["loc"]
    if len(place) < 2 or not isinstance(place[1], str):
        return "The request isn't in a form Accountable understands.", None
    field = place[1]
    if error["type"] == "extra_forbidden":
        return "Accountable doesn't have this field.", field
    label = LABELS.get(field, field.removesuffix("_id").replace("_", " ").capitalize())
    if error["type"] in ("missing", "string_too_short") or error["input"] is None:
        return f"{label} is required.", field
    if error["type"] == "string_too_long":
        return f"{label} can be up to {error['ctx']['max_length']:,} characters.", field
    return WRONG.get(field, f"{label} isn't valid."), field


def add_problem_handlers(app: FastAPI) -> None:
    @app.middleware("http")
    async def changes_must_be_json(request: Request, call_next):
        """A form on another website can only send other types, so it can't change anything."""
        kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if request.method in ("POST", "PUT", "PATCH") and kind != "application/json":
            return problem(415, "Changes must be sent as JSON.")
        return await call_next(request)

    @app.exception_handler(RequestValidationError)
    def bad_input(_request: Request, error: RequestValidationError) -> JSONResponse:
        first = error.errors()[0]
        if first["loc"][0] == "path":
            return problem(404, NOT_FOUND)
        return problem(422, *_describe(first))

    @app.exception_handler(InvalidInput)
    def invalid(_request: Request, error: InvalidInput) -> JSONResponse:
        return problem(422, str(error), error.field)

    @app.exception_handler(RecordNotFound)
    def not_found(_request: Request, _error: RecordNotFound) -> JSONResponse:
        return problem(404, NOT_FOUND)

    @app.exception_handler(Conflict)
    def conflict(_request: Request, error: Conflict) -> JSONResponse:
        return problem(409, str(error))

    @app.exception_handler(HTTPException)
    def wrong_address(_request: Request, error: HTTPException) -> JSONResponse:
        message = (
            NOT_FOUND if error.status_code == 404 else "Accountable can't do that here."
        )
        return problem(error.status_code, message)

    # The server also logs the details in the terminal.
    @app.exception_handler(Exception)
    def unexpected(_request: Request, _error: Exception) -> JSONResponse:
        return problem(
            500, "Something went wrong in Accountable, and nothing was changed."
        )
