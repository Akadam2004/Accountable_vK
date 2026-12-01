"""Checking sign-in tokens (spec 3.6, U1, C18), with signing keys the tests make themselves."""

import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from backend.config import StartupError
from backend.main import create_app
from backend.sign_in import NO_SIGNING_KEYS
from backend.tests.helpers import SUPABASE_URL, SigningKey, sign_in_as_stand_in

REFUSED = {"detail": "Sign in to continue."}
# Plain words, long enough for HS256.
PUBLISHABLE_KEY = "test-publishable-key-as-long-as-a-real-one"


def me(client, token: str | None = None, authorization: str | None = None):
    header = authorization or (f"Bearer {token}" if token else None)
    return client.get("/api/me", headers={"Authorization": header} if header else {})


@pytest.mark.parametrize("key", ["ES256", "EdDSA", "RS256"])
def test_a_valid_token_signs_in_the_person_it_names(anonymous_client, make_token, key):
    response = me(anonymous_client, make_token(key))
    assert response.status_code == 200
    person = response.json()
    assert (person["name"], person["email"]) == ("Jordan Blake", "jordan.blake@example.com")
    assert person["initials"] == "JB"


class TestRefused:
    """Each of these is refused with 401 "Sign in to continue." (spec 3.6, U1, A10)."""

    def refused(self, response):
        assert response.status_code == 401
        assert response.json() == REFUSED

    def test_no_token(self, anonymous_client):
        self.refused(me(anonymous_client))

    @pytest.mark.parametrize("header", ["Basic dXNlcjpwdw==", "Bearer", "Bearer ", "token"])
    def test_a_header_that_isnt_bearer(self, anonymous_client, header):
        self.refused(me(anonymous_client, authorization=header))

    def test_hs256_signed_with_the_publishable_key(self, anonymous_client, make_token):
        claims = jwt.decode(make_token(), options={"verify_signature": False})
        forged = jwt.encode(
            claims, PUBLISHABLE_KEY, algorithm="HS256", headers={"kid": "test-es256"}
        )
        self.refused(me(anonymous_client, forged))

    def test_alg_none(self, anonymous_client, make_token):
        claims = jwt.decode(make_token(), options={"verify_signature": False})
        unsigned = jwt.encode(claims, "", algorithm="none", headers={"kid": "test-es256"})
        self.refused(me(anonymous_client, unsigned))

    def test_an_expired_token(self, anonymous_client, make_token):
        self.refused(me(anonymous_client, make_token(exp=int(time.time()) - 60)))

    @pytest.mark.parametrize(
        "claim",
        [
            {"iss": "https://another-project.supabase.co/auth/v1"},
            {"aud": "anon"},
            {"role": "anon"},
            {"role": "service_role"},
            {"sub": None},
            {"sub": ""},
            {"is_anonymous": True},
        ],
        ids=str,
    )
    def test_a_wrong_or_missing_claim(self, anonymous_client, make_token, claim):
        self.refused(me(anonymous_client, make_token(**claim)))

    def test_a_key_supabase_doesnt_publish(self, anonymous_client, jwks):
        stranger = SigningKey("unknown", "ES256", ec.generate_private_key(ec.SECP256R1()))
        token = jwt.encode(
            {"sub": "x", "role": "authenticated", "aud": "authenticated"},
            stranger.private_key,
            algorithm="ES256",
            headers={"kid": stranger.kid},
        )
        self.refused(me(anonymous_client, token))

    def test_something_that_isnt_a_token(self, anonymous_client):
        self.refused(me(anonymous_client, "not-a-token"))


class TestTheKeys:
    def test_two_requests_with_a_known_key_fetch_no_more(self, anonymous_client, make_token, jwks):
        me(anonymous_client, make_token())
        fetched = jwks.fetches
        me(anonymous_client, make_token())
        me(anonymous_client, make_token("EdDSA"))
        assert jwks.fetches == fetched == 1

    def test_a_rotated_key_works_without_a_restart(self, anonymous_client, make_token, jwks):
        """A token naming a key it doesn't have makes one more fetch, then passes."""
        rotated = jwks.keys.pop()
        assert me(anonymous_client, make_token("ES256")).status_code == 200
        assert jwks.fetches == 1

        jwks.keys.append(rotated)
        assert me(anonymous_client, make_token(rotated.algorithm)).status_code == 200
        assert jwks.fetches == 2

    def test_unknown_keys_make_at_most_one_fetch_in_a_while(
        self, anonymous_client, make_token, jwks
    ):
        """Someone with no account can't make the API ask Supabase for its keys on every
        request, by naming keys that don't exist."""
        assert me(anonymous_client, make_token("ES256")).status_code == 200
        assert jwks.fetches == 1
        for name in ("one", "two", "three"):
            token = make_token("ES256", headers={"kid": name})
            assert me(anonymous_client, token).status_code == 401
        assert jwks.fetches == 2


class TestTheStandIn:
    """Spec C18 and A13."""

    def test_its_token_works_while_stand_in_sign_in_is_on(self, client):
        assert me(client).json()["name"] == "Alex Morgan"

    def test_its_token_and_route_are_gone_when_its_off(self, client, database_url, monkeypatch):
        stand_in_token = client.headers["Authorization"]
        monkeypatch.delenv("ACCOUNTABLE_STAND_IN")
        with TestClient(create_app(database_url)) as other:
            assert other.post("/api/_stand-in/sign-in").status_code == 404
            assert me(other, authorization=stand_in_token).status_code == 401

    def test_its_token_is_made_at_random_when_the_api_starts(self, client, database_url):
        with TestClient(create_app(database_url)) as restarted:
            assert me(restarted, authorization=client.headers["Authorization"]).status_code == 401

    def test_signing_in_adds_alex_morgans_row_if_its_missing(self, anonymous_client):
        sign_in_as_stand_in(anonymous_client)
        assert me(anonymous_client).json()["email"] == "alex.morgan@example.com"


class TestStartingUp:
    def built_app(self, monkeypatch, database_url, **settings):
        monkeypatch.setenv("ACCOUNTABLE_SERVE_FRONTEND", "1")
        monkeypatch.setenv("DATABASE_URL", database_url)
        monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
        monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
        for name, value in settings.items():
            if value is None:
                monkeypatch.delenv(name)
            else:
                monkeypatch.setenv(name, value)
        return create_app()

    def start(self, app):
        with TestClient(app):
            pass

    def test_stand_in_with_a_postgres_database_is_refused(self, monkeypatch):
        monkeypatch.setenv("ACCOUNTABLE_STAND_IN", "1")
        app = create_app("postgresql://user:pw@db.example.com/postgres")
        with pytest.raises(StartupError, match="only on a local SQLite file"):
            self.start(app)

    def test_stand_in_as_the_built_app_is_refused(self, monkeypatch, database_url):
        app = self.built_app(monkeypatch, database_url, ACCOUNTABLE_STAND_IN="1")
        with pytest.raises(StartupError, match="never as the built app"):
            self.start(app)

    def test_the_test_reset_as_the_built_app_is_refused(self, monkeypatch, database_url):
        app = self.built_app(monkeypatch, database_url, ACCOUNTABLE_TEST_RESET="1")
        with pytest.raises(StartupError, match="never runs with it as the built app"):
            self.start(app)

    @pytest.mark.parametrize(
        "missing", ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]
    )
    def test_the_built_app_names_a_missing_setting(self, monkeypatch, database_url, missing):
        app = self.built_app(monkeypatch, database_url, **{missing: None})
        with pytest.raises(StartupError, match=f"needs {missing}\\."):
            self.start(app)

    def test_the_built_app_stops_when_supabase_publishes_no_keys(
        self, monkeypatch, database_url, jwks
    ):
        jwks.keys.clear()
        with pytest.raises(StartupError) as stopped:
            self.start(self.built_app(monkeypatch, database_url))
        assert str(stopped.value) == NO_SIGNING_KEYS
        assert "Turn on JWT signing keys" in NO_SIGNING_KEYS

    def test_the_built_app_starts_anyway_when_supabase_cant_be_reached(
        self, monkeypatch, database_url
    ):
        def unreachable(_client):
            raise jwt.PyJWKClientConnectionError("Supabase can't be reached.")

        monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", unreachable)
        self.start(self.built_app(monkeypatch, database_url))

    def test_the_built_app_fetches_the_keys_when_it_starts(self, monkeypatch, database_url, jwks):
        self.start(self.built_app(monkeypatch, database_url))
        assert jwks.fetches == 1

    def test_an_api_that_isnt_the_built_app_fetches_nothing(self, monkeypatch, client, jwks):
        """Success criterion 1: `npm run dev` and the tests never touch Supabase, even with
        its settings in the environment."""
        monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
        for path in ("/api/me", "/api/organizations", "/api/dashboard"):
            assert client.get(path).status_code == 200
        assert jwks.fetches == 0
