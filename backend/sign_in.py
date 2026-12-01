"""Signing in (spec 3.6, U1, C18): checking each request's token, and the stand-in user.

The browser signs in with Supabase and sends its access token on every call. The API
checks the token itself, against the project's public signing keys, and takes the person
from it, never from anything else in the request. Under `npm run dev` and the tests, a
stand-in token made when the API starts signs in as the sample data's Alex Morgan.
"""

import secrets
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Annotated

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request

from backend import config, db, users
from backend.config import StartupError

SIGN_IN_REQUIRED = "Sign in to continue."
NO_SIGNING_KEYS = (
    "Supabase publishes no signing keys for this project, so the API can't check who's "
    "signed in. Turn on JWT signing keys in the Supabase project's settings, then start again."
)
# Asymmetric only: a token signed with a shared secret, or with none, never passes.
ALGORITHMS = ["RS256", "ES256", "EdDSA"]
SIGNED_IN_ROLE = "authenticated"

STAND_IN_CLAIMS = {
    "sub": users.STAND_IN.auth_id,
    "email": users.STAND_IN.email,
    "user_metadata": {"display_name": users.STAND_IN.name},
}


class Tokens:
    """Supabase's tokens, checked against the keys it publishes for the project.

    The keys are kept, and fetched again when a token names one that isn't among them,
    so a key rotated in Supabase works without a restart.
    """

    def __init__(self, supabase_url: str):
        self.issuer = f"{supabase_url}/auth/v1"
        self.keys = jwt.PyJWKClient(f"{self.issuer}/.well-known/jwks.json", timeout=10)

    def claims(self, token: str) -> dict:
        """The token's claims. Raises `jwt.PyJWTError` if it fails any check in spec 3.6."""
        key = self.keys.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience=SIGNED_IN_ROLE,
            issuer=self.issuer,
            options={"require": ["exp", "iss", "aud", "sub", "role"]},
        )
        if claims["role"] != SIGNED_IN_ROLE:
            raise jwt.InvalidTokenError("The token isn't for a signed-in person.")
        if not isinstance(claims["sub"], str) or not claims["sub"]:
            raise jwt.InvalidTokenError("The token names no one.")
        if claims.get("is_anonymous") is True:
            raise jwt.InvalidTokenError("Anonymous sign-ins aren't accepted.")
        return claims

    def check_signing_keys(self) -> None:
        """Stops the built app when Supabase publishes no keys, as a project that still signs
        with a shared secret does. If Supabase can't be reached, the keys come with the first
        token instead."""
        try:
            self.keys.get_signing_keys()
        except jwt.PyJWKClientConnectionError:
            return
        except jwt.PyJWTError as error:
            raise StartupError(NO_SIGNING_KEYS) from error


@dataclass(frozen=True)
class Gate:
    """What this API accepts as a sign-in: Supabase's tokens, when it knows the project, and
    the stand-in token, only while stand-in sign-in is on (spec C18)."""

    tokens: Tokens | None
    stand_in_token: str | None

    @classmethod
    def from_settings(cls) -> "Gate":
        supabase_url = config.supabase_url()
        return cls(
            tokens=Tokens(supabase_url) if supabase_url else None,
            stand_in_token=secrets.token_urlsafe(32) if config.stand_in_enabled() else None,
        )

    def claims(self, authorization: str | None) -> Mapping:
        """Who the `Authorization` header signs in, or a 401."""
        scheme, _, token = (authorization or "").partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise _refused()
        if self.stand_in_token and secrets.compare_digest(
            token.encode(), self.stand_in_token.encode()
        ):
            return STAND_IN_CLAIMS
        if self.tokens is None:
            raise _refused()
        try:
            return self.tokens.claims(token)
        except jwt.PyJWTError:
            raise _refused() from None


def _refused() -> HTTPException:
    return HTTPException(401, SIGN_IN_REQUIRED, headers={"WWW-Authenticate": "Bearer"})


def current_user(request: Request, conn: db.Conn) -> users.User:
    """The signed-in person, kept up to date in `users` (spec C17), or a 401 (U1)."""
    gate: Gate = request.app.state.gate
    return users.remember(conn, gate.claims(request.headers.get("authorization")))


CurrentUser = Annotated[users.User, Depends(current_user)]

# ---------- Routes ----------

router = APIRouter(tags=["sign-in"])


@router.get("/me")
def me_route(user: CurrentUser) -> dict:
    """The signed-in person, with the team's time zone (spec A11, C23)."""
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "initials": user.initials,
        "time_zone": config.team_time_zone(),
    }


stand_in_router = APIRouter(tags=["sign-in"])


@stand_in_router.post("/_stand-in/sign-in")
def stand_in_route(request: Request, conn: db.Conn) -> dict:
    """A session for the stand-in user (spec A13). Their row is added if it's missing."""
    users.remember(conn, STAND_IN_CLAIMS)
    return {"access_token": request.app.state.gate.stand_in_token}
