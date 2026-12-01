"""The built app serves the frontend as well as the API (spec C21, 3.7)."""

import pytest
from fastapi.testclient import TestClient

from backend import web
from backend.main import create_app
from backend.tests.helpers import SUPABASE_URL

PAGE = "<!doctype html><title>Accountable</title>"
HEADERS = ("Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy")


@pytest.fixture
def dist(tmp_path, monkeypatch):
    """A built frontend: the app's page, a script and a picture."""
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text(PAGE)
    (tmp_path / "assets" / "index-abc123.js").write_text("console.log('app')")
    (tmp_path / "favicon.svg").write_text("<svg/>")
    monkeypatch.setattr(web, "DIST", tmp_path)
    return tmp_path


@pytest.fixture
def built_app(dist, database_url, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_SERVE_FRONTEND", "1")
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
    with TestClient(create_app()) as client:
        yield client


@pytest.mark.parametrize("path", ["/", "/deals/12", "/pipeline", "/no/such/page"])
def test_the_apps_page_is_served_at_any_address_not_under_api(built_app, path):
    response = built_app.get(path)
    assert response.status_code == 200
    assert response.text == PAGE
    assert response.headers["content-type"].startswith("text/html")


def test_the_built_files_are_served_as_themselves(built_app):
    script = built_app.get("/assets/index-abc123.js")
    assert script.text == "console.log('app')"
    assert "javascript" in script.headers["content-type"]
    assert built_app.get("/favicon.svg").text == "<svg/>"


def test_nothing_outside_the_build_is_served(built_app, dist):
    (dist.parent / "secret.txt").write_text("not for the browser")
    assert built_app.get("/../secret.txt").text == PAGE
    assert built_app.get("/%2e%2e/secret.txt").text == PAGE


def test_an_unknown_address_under_api_is_a_json_404(built_app):
    response = built_app.get("/api/no-such-thing")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_any_method_to_an_unknown_address_under_api_is_a_404(built_app, method):
    """Spec A13: the stand-in sign-in, with it off, is a 404 whatever the method."""
    response = getattr(built_app, method)("/api/_stand-in/sign-in")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_the_page_is_only_served_to_get(built_app):
    response = built_app.post("/deals/12")
    assert response.status_code == 405
    assert response.headers["Allow"] == "GET, HEAD"


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
def test_the_built_app_doesnt_publish_its_own_description(built_app, path):
    assert built_app.get(path).text == PAGE


def test_the_api_still_answers(built_app):
    assert built_app.get("/api/health").json() == {"ok": True}
    assert built_app.get("/api/me").status_code == 401


@pytest.mark.parametrize("path", ["/", "/assets/index-abc123.js", "/api/health", "/api/nothing"])
def test_every_response_carries_the_security_headers(built_app, path):
    headers = built_app.get(path).headers
    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    policy = dict(
        part.strip().split(" ", 1) for part in headers["Content-Security-Policy"].split(";")
    )
    assert policy["script-src"] == "'self'"
    assert policy["connect-src"] == f"'self' {SUPABASE_URL}"
    assert policy["frame-ancestors"] == "'none'"
    assert policy["style-src"] == "'self' 'unsafe-inline'"


def test_an_api_that_isnt_the_built_app_still_publishes_its_description(client):
    assert client.get("/openapi.json").status_code == 200


def test_an_api_that_isnt_the_built_app_sends_neither_the_headers_nor_the_page(dist, client):
    assert client.get("/").status_code == 404
    response = client.get("/api/health")
    assert not any(name in response.headers for name in HEADERS)
