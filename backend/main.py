"""The FastAPI app: `uvicorn backend.main:app`."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request

from backend import clock, config, db, errors
from backend.crm import routers as crm_routers
from backend.seed import seed


def create_app(database_url: str | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = db.make_engine(database_url or config.database_url())
        new = db.is_new(engine)
        db.create_schema(engine)
        if new:
            # A database that exists but is empty is left empty.
            with engine.begin() as conn:
                seed(conn, clock.today(), clock.now())
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    errors.register(app)
    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict:
        return {"ok": True}

    if config.test_reset_enabled():

        @api.post("/_test/reset")
        def test_reset(request: Request) -> dict:
            """Fresh tables and sample data, for the end-to-end tests only."""
            engine = request.app.state.engine
            db.metadata.drop_all(engine)
            db.create_schema(engine)
            with engine.begin() as conn:
                seed(conn, clock.today(), clock.now())
            return {"ok": True}

    for router in crm_routers:
        api.include_router(router)
    app.include_router(api)
    return app


app = create_app()
