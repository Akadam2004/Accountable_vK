"""People's names, initials and rows in `users` (spec C17, U5, U6, A11)."""

import pytest
from sqlalchemy import event, func, select

from backend import db, users

ALEX = {"sub": "auth-alex", "email": "alex.morgan@example.com"}


class TestAPersonsName:
    def test_is_the_display_name(self):
        assert users.display_name_from({"display_name": "Alex Morgan"}) == "Alex Morgan"

    def test_then_full_name_then_name(self):
        assert users.display_name_from({"full_name": "Alex Morgan", "name": "Al"}) == "Alex Morgan"
        assert users.display_name_from({"name": "Al", "display_name": "  "}) == "Al"

    def test_is_the_email_when_theres_none(self):
        assert users.display_name_from({}) is None
        assert users.display_name_from(None) is None
        assert users.person_name(None, "alex@example.com") == "alex@example.com"
        assert users.person_name("Alex Morgan", "alex@example.com") == "Alex Morgan"


class TestInitials:
    @pytest.mark.parametrize(
        ("name", "email", "initials"),
        [
            ("Alex Morgan", "x@example.com", "AM"),
            ("Alex", "x@example.com", "A"),
            ("alex de la morgan", "x@example.com", "AM"),
            (None, "alex.morgan@example.com", "AM"),
            (None, "alex@example.com", "A"),
            (None, "alex-morgan@example.com", "AM"),
            (None, "alex_jo_morgan@example.com", "AM"),
            (None, ".alex..morgan.@example.com", "AM"),
        ],
    )
    def test_come_from_the_name_or_the_email(self, name, email, initials):
        assert users.initials(name, email) == initials


def remembered(conn, **claims):
    return users.remember(conn, {**ALEX, **claims})


def count_users(conn) -> int:
    return conn.execute(select(func.count()).select_from(db.users)).scalar_one()


class TestRemembering:
    def test_a_first_sign_in_adds_the_persons_row(self, engine):
        with engine.begin() as conn:
            alex = remembered(conn, user_metadata={"display_name": "Alex Morgan"})
            assert (alex.name, alex.email, alex.initials) == (
                "Alex Morgan",
                "alex.morgan@example.com",
                "AM",
            )
            assert count_users(conn) == 1

    def test_a_changed_name_in_a_later_token_updates_it(self, engine):
        with engine.begin() as conn:
            first = remembered(conn, user_metadata={"display_name": "Alex"})
            later = remembered(conn, user_metadata={"display_name": "Alex Morgan"})
            assert later.id == first.id
            row = conn.execute(select(db.users)).one()
            assert row.display_name == "Alex Morgan"

    def test_an_unchanged_token_writes_nothing(self, engine):
        with engine.begin() as conn:
            remembered(conn, user_metadata={"display_name": "Alex Morgan"})
        written = []

        def record(_conn, _cursor, statement, *_args):
            if statement.lstrip().upper().startswith(("INSERT", "UPDATE")):
                written.append(statement)

        event.listen(engine, "before_cursor_execute", record)
        with engine.begin() as conn:
            remembered(conn, user_metadata={"display_name": "Alex Morgan"})
        event.remove(engine, "before_cursor_execute", record)
        assert written == []

    def test_someone_another_request_has_just_added_still_has_one_row(self, engine):
        """Two first requests at once each find no row, and both save it (spec C17)."""
        with engine.begin() as conn:
            first = users.save(conn, "auth-alex", "alex.morgan@example.com", None)
            second = users.save(conn, "auth-alex", "alex.morgan@example.com", "Alex Morgan")
            assert second == first
            assert count_users(conn) == 1


def test_me_gives_the_signed_in_person(client):
    me = client.get("/api/me").json()
    assert me == {
        "id": me["id"],
        "name": "Alex Morgan",
        "email": "alex.morgan@example.com",
        "initials": "AM",
        "time_zone": None,
    }


def test_me_gives_the_teams_time_zone(client, monkeypatch):
    """Spec C23: the browser takes the team's day from it."""
    monkeypatch.setenv("TZ", "America/New_York")
    assert client.get("/api/me").json()["time_zone"] == "America/New_York"


def test_a_person_with_no_display_name_goes_by_their_email(client_as):
    me = client_as(None, "theo.ward@example.com").get("/api/me").json()
    assert (me["name"], me["initials"]) == ("theo.ward@example.com", "TW")
