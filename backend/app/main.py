from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import db, errors, security
from .routers import activities, contacts, dashboard, deals, organizations

log = logging.getLogger("accountable")


def prepare_database() -> None:
    """Create the tables, and fill a new, empty database with the sample data (R3)."""
    db.init_db()
    if db.is_empty():
        from .seed import load_sample

        load_sample(db.get_engine())
        log.warning("New database: loaded the sample data")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
    errors.install(app)
    security.install(app)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router)

    return app


app = create_app()
