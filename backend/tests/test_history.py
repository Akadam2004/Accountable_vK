"""Who added and changed each record, and saves that can't overwrite someone else's
(spec 2.1b, 2.1h, U7, C26, A10), for each of the four kinds of record."""

from dataclasses import dataclass
from datetime import datetime

import pytest
from sqlalchemy import insert

from backend import db

JORDAN = ("Jordan Blake", "jordan.blake@example.com")
NOON = datetime(2026, 11, 30, 12, 0)


@dataclass
class Kind:
    name: str
    path: str
    body: dict
    change: dict
    other_change: dict
    not_found: str


@pytest.fixture(params=["organization", "contact", "deal", "activity"])
def kind(request, make_contact) -> Kind:
    name = request.param
    if name == "activity":
        body = {
            "type": "note",
            "description": "Spoke to Grace.",
            "occurred_at": "2026-11-20T10:00:00",
            "contact_id": make_contact()["id"],
        }
        return Kind(
            name,
            "/api/activities",
            body,
            {"description": "Spoke to Grace again."},
            {"description": "Called Grace."},
            "That activity doesn't exist.",
        )
    body = {"name": "Northwind"}
    if name == "deal":
        body = {"name": "Northwind", "stage": "new", "value": 1000}
    path = {"organization": "/api/organizations", "contact": "/api/contacts", "deal": "/api/deals"}
    return Kind(
        name,
        path[name],
        body,
        {"name": "Northwind Ltd"},
        {"name": "Northwind Limited"},
        f"That {name} doesn't exist.",
    )


@pytest.fixture
def record(client, kind) -> dict:
    response = client.post(kind.path, json=kind.body)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def jordan(client_as):
    return client_as(*JORDAN)


def url(kind: Kind, record: dict) -> str:
    return f"{kind.path}/{record['id']}"


def people(record: dict) -> tuple:
    return (record["created_by_name"], record["updated_by_name"], record["version"])


def test_a_create_records_the_signed_in_person_at_version_1(record):
    assert people(record) == ("Alex Morgan", "Alex Morgan", 1)


def test_an_edit_records_the_editor_and_the_next_version(kind, record, jordan):
    edited = jordan.patch(url(kind, record), json={**kind.change, "version": 1})
    assert edited.status_code == 200, edited.text
    assert people(edited.json()) == ("Alex Morgan", "Jordan Blake", 2)


def test_a_save_from_an_old_version_is_refused_and_nothing_is_saved(kind, record, client, jordan):
    jordan.patch(url(kind, record), json={**kind.change, "version": 1})

    stale = client.patch(url(kind, record), json={**kind.other_change, "version": 1})
    assert stale.status_code == 409
    assert stale.json() == {
        "detail": f"Jordan Blake changed this {kind.name} after you opened it. "
        "Reload to see their changes, then make yours again."
    }
    stale_delete = client.delete(url(kind, record), params={"version": 1})
    assert stale_delete.status_code == 409

    kept = client.get(url(kind, record)).json()
    assert people(kept) == ("Alex Morgan", "Jordan Blake", 2)
    assert {field: kept[field] for field in kind.change} == kind.change


def test_a_record_someone_else_has_deleted_gives_404(kind, record, client, jordan):
    assert jordan.delete(url(kind, record), params={"version": 1}).status_code == 204
    for response in (
        client.patch(url(kind, record), json={**kind.change, "version": 1}),
        client.delete(url(kind, record), params={"version": 1}),
    ):
        assert response.status_code == 404
        assert response.json() == {"detail": kind.not_found}


def test_who_added_or_changed_it_in_the_body_is_ignored(kind, client, jordan):
    """The person always comes from the sign-in (spec U7, C19)."""
    claimed = {"created_by": 2, "updated_by": 2, "created_by_name": "Maya Collins", "version": 7}
    created = client.post(kind.path, json={**kind.body, **claimed}).json()
    assert people(created) == ("Alex Morgan", "Alex Morgan", 1)
    edited = jordan.patch(url(kind, created), json={**kind.change, **claimed, "version": 1})
    assert people(edited.json()) == ("Alex Morgan", "Jordan Blake", 2)


def test_a_record_from_before_sign_in_lists_no_one(client, engine):
    """Spec 2.1b and R5."""
    with engine.begin() as conn:
        conn.execute(
            insert(db.organizations).values(
                name="Old Ltd", name_lower="old ltd", created_at=NOON, updated_at=NOON
            )
        )
    [old] = client.get("/api/organizations").json()
    assert people(old) == (None, None, 1)


class TestChangesThatDontCheckTheVersion:
    def test_mark_done_and_its_undo_record_who_changed_the_activity(
        self, client, make_activity, make_contact, jordan
    ):
        activity = make_activity(contact_id=make_contact()["id"], follow_up_date="2026-12-01")
        done = jordan.patch(f"/api/activities/{activity['id']}", json={"done": True})
        assert done.status_code == 200
        assert (done.json()["done"], *people(done.json())) == (
            True,
            "Alex Morgan",
            "Jordan Blake",
            2,
        )
        undone = client.patch(f"/api/activities/{activity['id']}", json={"done": False}).json()
        assert (undone["done"], *people(undone)) == (False, "Alex Morgan", "Alex Morgan", 3)

    def test_an_activity_edit_beyond_done_needs_the_version(
        self, client, make_activity, make_contact
    ):
        activity = make_activity(contact_id=make_contact()["id"])
        response = client.patch(
            f"/api/activities/{activity['id']}", json={"done": True, "description": "Edited"}
        )
        assert response.status_code == 422
        assert response.json()["errors"] == [
            {"field": "version", "message": "Version is required."}
        ]

    def test_a_move_records_who_moved_the_deal_and_raises_its_version_only(
        self, client, make_deal, jordan
    ):
        first = make_deal(name="First", stage="proposal")
        second = make_deal(name="Second", stage="proposal")
        moved = jordan.post(
            f"/api/deals/{second['id']}/move", json={"stage": "proposal", "after_id": None}
        ).json()
        assert people(moved) == ("Alex Morgan", "Jordan Blake", 2)
        shifted = client.get(f"/api/deals/{first['id']}").json()
        assert shifted["position"] == 1
        assert people(shifted) == ("Alex Morgan", "Alex Morgan", 1)

    def test_deleting_an_organization_clears_links_without_changing_them(
        self, client, make_org, make_contact, make_deal
    ):
        org = make_org()
        contact = make_contact(organization_id=org["id"])
        deal = make_deal(organization_id=org["id"])
        client.delete(f"/api/organizations/{org['id']}", params={"version": 1})
        for path in (f"/api/contacts/{contact['id']}", f"/api/deals/{deal['id']}"):
            unlinked = client.get(path).json()
            assert unlinked["organization_id"] is None
            assert people(unlinked) == ("Alex Morgan", "Alex Morgan", 1)
