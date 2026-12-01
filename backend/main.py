"""The FastAPI app: `uvicorn backend.main:app`."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI

from backend import clock, config, db, errors, migrate, sign_in, web
from backend.config import StartupError
from backend.crm import routers as crm_routers
from backend.seed import seed

STAND_IN_REFUSED = (
    "Stand-in sign-in (ACCOUNTABLE_STAND_IN=1) lets anyone in without a password, so the API "
    "runs with it only on a local SQLite file, and never as the built app."
)
TEST_RESET_REFUSED = (
    "The test reset (ACCOUNTABLE_TEST_RESET=1) wipes the database without a sign-in, so the "
    "API never runs with it as the built app."
)


def check_settings(database_url: str) -> None:
    """The checks made before anything else at start (spec N13, C18)."""
    missing = config.missing_settings()
    if config.serves_frontend() and missing:
        raise StartupError(
            f"The built app needs {', '.join(missing)}. Add it to .env on this computer, or "
            "in Render's dashboard, then start again."
        )
    if config.stand_in_enabled() and (not db.is_sqlite(database_url) or config.serves_frontend()):
        raise StartupError(STAND_IN_REFUSED)
    if config.test_reset_enabled() and config.serves_frontend():
        raise StartupError(TEST_RESET_REFUSED)


def create_app(database_url: str | None = None) -> FastAPI:
    built_app = config.serves_frontend()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        url = database_url or config.database_url()
        check_settings(url)
        engine = db.make_engine(url)
        # One transaction, so a first start that fails part way leaves no tables, and the
        # next start tries again (spec N15).
        with migrate.transaction(engine) as conn:
            if migrate.upgrade(conn):
                # A database that exists but is empty is left empty. The shared copy on
                # Supabase gets no made-up teammates (spec C24).
                seed(conn, clock.today(), clock.now(), with_teammates=not built_app)
        if built_app:
            app.state.gate.tokens.check_signing_keys()
        app.state.engine = engine
        yield
        engine.dispose()

    # The built app is public, so it doesn't publish its own description at /docs, /redoc
    # and /openapi.json (spec U1).
    app = FastAPI(
        title="Accountable",
        lifespan=lifespan,
        docs_url=None if built_app else "/docs",
        redoc_url=None if built_app else "/redoc",
        openapi_url=None if built_app else "/openapi.json",
    )
    app.state.gate = sign_in.Gate.from_settings()
    errors.register(app)

    # Open on purpose (spec U1): Render's health check, and the test-only routes.
    open_routes = APIRouter(prefix="/api")

    @open_routes.get("/health")
    def health() -> dict:
        return {"ok": True}

    if config.test_reset_enabled():

        @open_routes.post("/_test/reset")
        def test_reset(conn: db.Conn) -> dict:
            """The sample data again, with the teammates, for the end-to-end tests only."""
            seed(conn, clock.today(), clock.now(), with_teammates=True)
            return {"ok": True}

    if config.stand_in_enabled():
        open_routes.include_router(sign_in.stand_in_router)

    # Everything else needs a sign-in, so a route added later needs one without asking.
    signed_in = APIRouter(prefix="/api", dependencies=[Depends(sign_in.current_user)])
    signed_in.include_router(sign_in.router)
    for router in crm_routers:
        signed_in.include_router(router)

    app.include_router(open_routes)
    app.include_router(signed_in)
    if built_app:
        web.serve_built_frontend(app)
    return app


app = create_app()
