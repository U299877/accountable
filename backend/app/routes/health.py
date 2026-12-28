"""Says whether the app can reach its database."""

from fastapi import APIRouter, Request
from sqlalchemy import literal, select

router = APIRouter(tags=["Health"])


@router.get("/api/health")
def health(request: Request) -> dict[str, str]:
    with request.app.state.engine.connect() as connection:
        connection.execute(select(literal(1)))
    return {"status": "ok"}
