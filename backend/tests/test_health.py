from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend import db
from backend.main import create_app


def test_health_answers_with_no_sign_in(anonymous_client):
    response = anonymous_client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"ok": True}


def test_reset_route_is_missing_without_the_setting(database_url):
    with TestClient(create_app(database_url)) as client:
        assert client.post("/api/_test/reset").status_code == 404


def test_reset_route_is_missing_unless_the_setting_is_1(database_url, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "yes")
    with TestClient(create_app(database_url)) as client:
        assert client.post("/api/_test/reset").status_code == 404


def test_the_reset_needs_no_sign_in_and_keeps_the_teammates(database_url, engine, monkeypatch):
    """The end-to-end tests reset before each test, and sign in as Alex Morgan after (A9)."""
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "1")
    with TestClient(create_app(database_url)) as client:
        assert client.post("/api/_test/reset").status_code == 200
    with engine.connect() as conn:
        names = conn.execute(select(db.users.c.display_name).order_by(db.users.c.id)).scalars()
        assert list(names) == ["Alex Morgan", "Jordan Blake", "Maya Collins", "Theo Ward"]
        assert conn.execute(select(func.count()).select_from(db.deals)).scalar_one() == 60
