"""Settings read from the environment."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


class StartupError(RuntimeError):
    """The API can't start. The message says why, in plain words."""


# What the built app needs (spec N13). `npm run dev`, `npm run seed` and the tests use none of them.
BUILT_APP_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


def _setting(name: str) -> str | None:
    """A setting's value, with a blank one counting as missing."""
    return os.environ.get(name, "").strip() or None


def local_database_url() -> str:
    """The SQLite file at `data/accountable.db`, which `npm run dev` and `npm run seed` use."""
    data_dir = REPO_ROOT / "data"
    data_dir.mkdir(exist_ok=True)
    return f"sqlite:///{data_dir / 'accountable.db'}"


def database_url() -> str:
    """The database to use: `DATABASE_URL`, or the local SQLite file."""
    return _setting("DATABASE_URL") or local_database_url()


def supabase_url() -> str | None:
    """The Supabase project's address, without a trailing slash."""
    url = _setting("SUPABASE_URL")
    return url.rstrip("/") if url else None


def supabase_publishable_key() -> str | None:
    return _setting("SUPABASE_PUBLISHABLE_KEY")


def missing_settings() -> list[str]:
    """The built app's settings that aren't set (spec N13)."""
    return [name for name in BUILT_APP_SETTINGS if _setting(name) is None]


def stand_in_enabled() -> bool:
    """`npm run dev` and the tests sign in as the stand-in user (spec C18)."""
    return os.environ.get("ACCOUNTABLE_STAND_IN") == "1"


def serves_frontend() -> bool:
    """Only `npm start` and `render.yaml` run the built app, which serves the frontend too."""
    return os.environ.get("ACCOUNTABLE_SERVE_FRONTEND") == "1"


def team_time_zone() -> str | None:
    """The team's time zone (spec C23), or none when `TZ` isn't set."""
    return _setting("TZ")


def test_reset_enabled() -> bool:
    """The end-to-end tests set ACCOUNTABLE_TEST_RESET=1 to get the reset route."""
    return os.environ.get("ACCOUNTABLE_TEST_RESET") == "1"
