"""What the tests share beyond fixtures: starting the API signed in, and edits and deletes
made as the app makes them, from the record's version as it was opened."""

from dataclasses import dataclass

import jwt
from cryptography.hazmat.primitives.asymmetric import ec, ed25519, rsa
from fastapi.testclient import TestClient

from backend.main import create_app

# Plain words, so gitleaks has nothing to find.
SUPABASE_URL = "https://example.supabase.co"


PrivateKey = ec.EllipticCurvePrivateKey | ed25519.Ed25519PrivateKey | rsa.RSAPrivateKey


@dataclass
class SigningKey:
    kid: str
    algorithm: str
    private_key: PrivateKey

    def jwk(self) -> dict:
        algorithm = jwt.get_algorithm_by_name(self.algorithm)
        public_jwk = algorithm.to_jwk(self.private_key.public_key(), as_dict=True)
        return {**public_jwk, "kid": self.kid, "alg": self.algorithm, "use": "sig"}


def signed_in_app(monkeypatch, database_url: str):
    """The API as the tests run it: stand-in sign-in on, and Supabase's tokens checked
    against the test keys."""
    monkeypatch.setenv("ACCOUNTABLE_STAND_IN", "1")
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    return create_app(database_url)


def sign_in_as_stand_in(client: TestClient) -> TestClient:
    response = client.post("/api/_stand-in/sign-in")
    assert response.status_code == 200, response.text
    client.headers["Authorization"] = f"Bearer {response.json()['access_token']}"
    return client


def edit(client: TestClient, path: str, changes: dict):
    """A PATCH sent with the record's current version."""
    version = client.get(path).json()["version"]
    return client.patch(path, json={**changes, "version": version})


def remove(client: TestClient, path: str):
    """A DELETE sent with the record's current version."""
    version = client.get(path).json()["version"]
    return client.delete(path, params={"version": version})
