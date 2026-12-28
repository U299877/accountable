"""Addresses for the two screens that sum everything up."""

from typing import Any

from fastapi import APIRouter

from app import schemas
from app.routes.connections import Reading
from app.services import views

router = APIRouter(prefix="/api", tags=["Overviews"])


@router.get("/pipeline", response_model=schemas.Pipeline)
def get_pipeline(connection: Reading) -> Any:
    return views.pipeline(connection)


@router.get("/dashboard", response_model=schemas.Dashboard)
def get_dashboard(connection: Reading) -> Any:
    return views.dashboard(connection)
