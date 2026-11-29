from fastapi.testclient import TestClient

from backend.main import create_app


def test_health_answers(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"ok": True}


def test_reset_route_is_missing_without_the_setting(database_url, monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TEST_RESET", raising=False)
    with TestClient(create_app(database_url)) as client:
        assert client.post("/api/_test/reset").status_code == 404


def test_reset_route_is_missing_unless_the_setting_is_1(database_url, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "yes")
    with TestClient(create_app(database_url)) as client:
        assert client.post("/api/_test/reset").status_code == 404


def test_reset_route_exists_with_the_setting(database_url, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "1")
    with TestClient(create_app(database_url)) as client:
        assert client.post("/api/_test/reset").status_code == 200
