import shutil
import time
import uuid
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, ed25519, rsa
from fastapi.testclient import TestClient

from backend import clock, db, migrate
from backend.seed import seed
from backend.tests.helpers import (
    SUPABASE_URL,
    SigningKey,
    sign_in_as_stand_in,
    signed_in_app,
)

FIXED_TODAY = date(2026, 11, 30)
FIXED_NOW = datetime(2026, 11, 30, 12, 0)

ISSUER = f"{SUPABASE_URL}/auth/v1"

# What the person running the tests may have set. The tests never use them (spec N8).
SETTINGS = (
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "ACCOUNTABLE_STAND_IN",
    "ACCOUNTABLE_SERVE_FRONTEND",
    "ACCOUNTABLE_TEST_RESET",
    "TZ",
)


@pytest.fixture(autouse=True)
def no_settings(monkeypatch):
    for name in SETTINGS:
        monkeypatch.delenv(name, raising=False)


# ---------- Databases: made once per run, copied for each test ----------


@pytest.fixture(scope="session")
def migrated_file(tmp_path_factory) -> Path:
    """An empty database with every migration run."""
    path = tmp_path_factory.mktemp("databases") / "migrated.db"
    engine = db.make_engine(f"sqlite:///{path}")
    with migrate.transaction(engine) as conn:
        migrate.upgrade(conn)
    engine.dispose()
    return path


@pytest.fixture(scope="session")
def seeded_file(migrated_file, tmp_path_factory) -> Path:
    """The sample data, with the teammates, seeded on the mockup's day at noon."""
    path = tmp_path_factory.mktemp("databases") / "seeded.db"
    shutil.copy(migrated_file, path)
    engine = db.make_engine(f"sqlite:///{path}")
    with engine.begin() as conn:
        seed(conn, FIXED_TODAY, FIXED_NOW, with_teammates=True)
    engine.dispose()
    return path


@pytest.fixture
def new_database_url(tmp_path) -> str:
    """A database that doesn't exist yet, so the API makes it and fills it at start."""
    return f"sqlite:///{tmp_path / 'new.db'}"


@pytest.fixture
def database_url(migrated_file, tmp_path) -> str:
    """An empty database for each test, with its tables, so the student's data is never
    touched and the API doesn't fill it at start."""
    path = tmp_path / "test.db"
    shutil.copy(migrated_file, path)
    return f"sqlite:///{path}"


@pytest.fixture
def seeded_database_url(seeded_file, tmp_path) -> str:
    path = tmp_path / "seeded.db"
    shutil.copy(seeded_file, path)
    return f"sqlite:///{path}"


@pytest.fixture
def engine(database_url):
    engine = db.make_engine(database_url)
    yield engine
    engine.dispose()


# ---------- Signing keys: made once per run, published by a stand-in for Supabase ----------


@pytest.fixture(scope="session")
def signing_keys() -> dict[str, SigningKey]:
    """EC P-256 and Ed25519 are quick to make. The one RSA key is made once per run."""
    return {
        "ES256": SigningKey("test-es256", "ES256", ec.generate_private_key(ec.SECP256R1())),
        "EdDSA": SigningKey("test-eddsa", "EdDSA", ed25519.Ed25519PrivateKey.generate()),
        "RS256": SigningKey(
            "test-rs256", "RS256", rsa.generate_private_key(public_exponent=65537, key_size=2048)
        ),
    }


@dataclass
class Jwks:
    """What the stand-in for Supabase publishes, and how often it's been asked."""

    keys: list[SigningKey]
    fetches: int = 0

    def fetch(self) -> dict:
        self.fetches += 1
        return {"keys": [key.jwk() for key in self.keys]}


@pytest.fixture(autouse=True)
def jwks(monkeypatch, signing_keys) -> Jwks:
    """Supabase's key endpoint is never reached: every fetch gets the test keys."""
    published = Jwks(keys=list(signing_keys.values()))
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda _client: published.fetch())
    return published


def claims_for(name: str | None, email: str) -> dict:
    """Claims like those in a Supabase access token for the person named."""
    now = int(time.time())
    return {
        "iss": ISSUER,
        "aud": "authenticated",
        "role": "authenticated",
        "sub": str(uuid.uuid5(uuid.NAMESPACE_URL, email)),
        "email": email,
        "user_metadata": {"display_name": name} if name else {},
        "is_anonymous": False,
        "iat": now,
        "exp": now + 3600,
    }


@pytest.fixture
def make_token(signing_keys):
    """A token like Supabase's for Jordan Blake, signed with a test key. Claims given replace
    Jordan's, and claims set to None are left out."""

    def make(key: str = "ES256", headers: dict | None = None, **overrides) -> str:
        signing_key = signing_keys[key]
        claims = {**claims_for("Jordan Blake", "jordan.blake@example.com"), **overrides}
        return jwt.encode(
            {name: value for name, value in claims.items() if value is not None},
            signing_key.private_key,
            algorithm=signing_key.algorithm,
            headers={"kid": signing_key.kid, **(headers or {})},
        )

    return make


# ---------- Clients ----------


@pytest.fixture
def client(monkeypatch, database_url):
    """Signed in as the stand-in, Alex Morgan, on an empty database."""
    with TestClient(signed_in_app(monkeypatch, database_url)) as test_client:
        yield sign_in_as_stand_in(test_client)


@pytest.fixture
def seeded_client(monkeypatch, seeded_database_url):
    """Signed in as the stand-in, on the sample data."""
    with TestClient(signed_in_app(monkeypatch, seeded_database_url)) as test_client:
        yield sign_in_as_stand_in(test_client)


@pytest.fixture
def anonymous_client(monkeypatch, database_url):
    """No one signed in."""
    with TestClient(signed_in_app(monkeypatch, database_url)) as test_client:
        yield test_client


@pytest.fixture
def client_as(client, make_token):
    """Another person, signed in to the same API with a token like Supabase's."""

    def sign_in(name: str | None, email: str) -> TestClient:
        token = make_token(**claims_for(name, email))
        return TestClient(client.app, headers={"Authorization": f"Bearer {token}"})

    return sign_in


@pytest.fixture
def fixed_today(monkeypatch) -> date:
    """Fix today at the mockup's day, 30 November 2026, and now at noon."""
    monkeypatch.setattr(clock, "today", lambda: FIXED_TODAY)
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW)
    return FIXED_TODAY


# ---------- Builders: create records through the API ----------


def _post(client, path, body):
    response = client.post(path, json=body)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def make_org(client):
    def make(**fields):
        return _post(client, "/api/organizations", {"name": "Northwind Ltd", **fields})

    return make


@pytest.fixture
def make_contact(client):
    def make(**fields):
        return _post(client, "/api/contacts", {"name": "Grace Liu", **fields})

    return make


@pytest.fixture
def make_deal(client):
    def make(**fields):
        return _post(
            client,
            "/api/deals",
            {"name": "Warehouse rollout", "stage": "new", "value": 10000, **fields},
        )

    return make


@pytest.fixture
def make_activity(client):
    def make(**fields):
        body = {
            "type": "note",
            "description": "Spoke to Grace.",
            "occurred_at": "2026-11-20T10:00:00",
            **fields,
        }
        return _post(client, "/api/activities", body)

    return make
