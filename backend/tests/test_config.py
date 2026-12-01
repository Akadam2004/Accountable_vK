import pytest

from backend import config


class TestTheDatabase:
    def test_is_database_url_when_its_set(self, monkeypatch):
        monkeypatch.setenv("DATABASE_URL", "postgresql://user@db.example.com/postgres")
        assert config.database_url() == "postgresql://user@db.example.com/postgres"

    def test_is_the_local_file_otherwise(self):
        assert config.database_url() == config.local_database_url()
        assert config.local_database_url().endswith("/data/accountable.db")

    def test_the_local_file_ignores_database_url(self, monkeypatch):
        """`npm run seed` uses it, so it can never touch Supabase (spec N2)."""
        monkeypatch.setenv("DATABASE_URL", "postgresql://user@db.example.com/postgres")
        assert config.local_database_url().endswith("/data/accountable.db")


class TestTheBuiltAppsSettings:
    def test_none_missing(self, monkeypatch):
        monkeypatch.setenv("DATABASE_URL", "postgresql://user@db.example.com/postgres")
        monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
        monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
        assert config.missing_settings() == []

    def test_each_missing_one_is_named(self, monkeypatch):
        assert config.missing_settings() == [
            "DATABASE_URL",
            "SUPABASE_URL",
            "SUPABASE_PUBLISHABLE_KEY",
        ]
        monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
        monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "  ")
        assert config.missing_settings() == ["DATABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]

    def test_the_supabase_url_loses_a_trailing_slash(self, monkeypatch):
        monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co/")
        assert config.supabase_url() == "https://example.supabase.co"


@pytest.mark.parametrize(
    ("setting", "is_on"),
    [
        ("ACCOUNTABLE_STAND_IN", config.stand_in_enabled),
        ("ACCOUNTABLE_SERVE_FRONTEND", config.serves_frontend),
    ],
)
def test_switches_turn_on_only_with_1(monkeypatch, setting, is_on):
    assert not is_on()
    for value in ("0", "true", "yes", ""):
        monkeypatch.setenv(setting, value)
        assert not is_on(), value
    monkeypatch.setenv(setting, "1")
    assert is_on()


def test_the_teams_time_zone_is_tz_or_none(monkeypatch):
    """Spec C23."""
    assert config.team_time_zone() is None
    monkeypatch.setenv("TZ", "America/New_York")
    assert config.team_time_zone() == "America/New_York"
