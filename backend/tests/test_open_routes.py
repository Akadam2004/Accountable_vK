"""The API refuses by default (spec U1, 3.6): every route under /api needs a sign-in, apart
from the three that are open on purpose."""

import re

import pytest
from fastapi.testclient import TestClient

from backend.tests.helpers import signed_in_app

OPEN = {
    ("GET", "/api/health"),
    ("POST", "/api/_test/reset"),
    ("POST", "/api/_stand-in/sign-in"),
}


@pytest.fixture
def every_route(monkeypatch, database_url):
    """The API with every route it can have, the test-only ones included."""
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "1")
    app = signed_in_app(monkeypatch, database_url)
    # The API's own description of itself lists every route and method.
    routes = [
        (method.upper(), path)
        for path, methods in app.openapi()["paths"].items()
        if path.startswith("/api")
        for method in methods
    ]
    with TestClient(app) as client:
        yield client, routes


def test_every_route_but_the_open_ones_answers_401_with_no_sign_in(every_route):
    client, routes = every_route
    assert len(routes) > 20, "the list of routes should be the whole API"
    open_ones = []
    for method, path in routes:
        if (method, path) in OPEN:
            open_ones.append((method, path))
            continue
        response = client.request(method, re.sub(r"\{[^}]+\}", "1", path), json={})
        assert response.status_code == 401, (method, path, response.text)
        assert response.json() == {"detail": "Sign in to continue."}
    assert set(open_ones) == OPEN


def test_the_open_ones_answer_with_no_sign_in(every_route):
    client, _routes = every_route
    for method, path in OPEN:
        assert client.request(method, path).status_code == 200, path
