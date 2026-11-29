"""Settings read from the environment."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def database_url() -> str:
    """The database to use: `DATABASE_URL`, or a SQLite file at `data/accountable.db`."""
    url = os.environ.get("DATABASE_URL")
    if url:
        return url
    data_dir = REPO_ROOT / "data"
    data_dir.mkdir(exist_ok=True)
    return f"sqlite:///{data_dir / 'accountable.db'}"


def test_reset_enabled() -> bool:
    """The end-to-end tests set ACCOUNTABLE_TEST_RESET=1 to get the reset route."""
    return os.environ.get("ACCOUNTABLE_TEST_RESET") == "1"
