"""The API. Run with: uvicorn app.main:app"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.config import database_path
from app.db import make_engine
from app.problems import add_problem_handlers
from app.routes import activities, contacts, deals, health, organizations, overviews
from app.seed import prepare


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = make_engine(database_path())
    prepare(app.state.engine)
    yield
    app.state.engine.dispose()


# The Swagger page at /docs loads its scripts from the internet. ReDoc is switched off.
app = FastAPI(title="Accountable", lifespan=lifespan, redoc_url=None)

add_problem_handlers(app)
# Refuses requests addressed to any other host name. There are no CORS headers,
# so browsers don't let other websites read from the API either.
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"], www_redirect=False
)
for section in (health, organizations, contacts, deals, activities, overviews):
    app.include_router(section.router)
