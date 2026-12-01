import pytest

from backend.tests.helpers import edit, remove

LOCKED = "Stage changes can't be edited or deleted. They go when the deal is deleted."


@pytest.mark.parametrize("kind", ["note", "call", "email"])
def test_creating_a_note_call_and_email(client, make_contact, kind):
    contact = make_contact()
    response = client.post(
        "/api/activities",
        json={
            "type": kind,
            "description": "  Talked about the rollout.  ",
            "occurred_at": "2026-11-20T10:15",
            "follow_up_date": "2026-12-01",
            "contact_id": contact["id"],
        },
    )
    assert response.status_code == 201
    activity = response.json()
    assert activity["type"] == kind
    assert activity["description"] == "Talked about the rollout."
    assert activity["occurred_at"] == "2026-11-20T10:15:00"
    assert activity["follow_up_date"] == "2026-12-01"
    assert activity["done"] is False
    assert activity["contact_name"] == "Grace Liu"


def test_type_description_and_date_are_required(client, make_contact):
    contact = make_contact()
    response = client.post(
        "/api/activities", json={"contact_id": contact["id"], "description": " "}
    )
    assert response.status_code == 422
    assert response.json()["errors"] == [
        {"field": "type", "message": "Type is required."},
        {"field": "description", "message": "Description is required."},
        {"field": "occurred_at", "message": "Date is required."},
    ]


def test_no_link_gives_422(client):
    response = client.post(
        "/api/activities",
        json={"type": "note", "description": "Floating", "occurred_at": "2026-11-20T10:00"},
    )
    assert response.status_code == 422
    assert response.json()["errors"] == [
        {"field": "contact_id", "message": "Link the activity to a contact, a deal or both."}
    ]


def test_a_link_to_a_missing_contact_or_deal_gives_422(client):
    body = {"type": "note", "description": "A", "occurred_at": "2026-11-20T10:00"}
    contact = client.post("/api/activities", json={**body, "contact_id": 999})
    assert contact.status_code == 422
    assert contact.json()["errors"] == [
        {"field": "contact_id", "message": "That contact doesn't exist."}
    ]
    deal = client.post("/api/activities", json={**body, "deal_id": 999})
    assert deal.json()["errors"] == [{"field": "deal_id", "message": "That deal doesn't exist."}]


def test_a_stage_change_cant_be_created(client, make_deal):
    deal = make_deal()
    response = client.post(
        "/api/activities",
        json={
            "type": "stage_change",
            "description": "Moved",
            "occurred_at": "2026-11-20T10:00",
            "deal_id": deal["id"],
        },
    )
    assert response.status_code == 422
    assert response.json()["errors"] == [
        {
            "field": "type",
            "message": "Stage changes are added by themselves when a deal changes stage.",
        }
    ]


def test_filtering_by_contact_and_by_deal_newest_first_with_names(
    client, make_org, make_contact, make_deal, make_activity
):
    org = make_org()
    grace = make_contact(name="Grace Liu", organization_id=org["id"])
    peter = make_contact(name="Peter Lang")
    deal = make_deal(name="Warehouse rollout", contact_id=grace["id"], organization_id=org["id"])
    older = make_activity(
        contact_id=grace["id"], occurred_at="2026-11-01T09:00", description="Older"
    )
    newer = make_activity(
        contact_id=grace["id"],
        deal_id=deal["id"],
        occurred_at="2026-11-20T09:00",
        description="Newer",
    )
    same_time = make_activity(
        deal_id=deal["id"], occurred_at="2026-11-20T09:00", description="Same time, later id"
    )
    make_activity(contact_id=peter["id"], description="Peter's")

    by_contact = client.get(f"/api/activities?contact_id={grace['id']}").json()
    assert [a["id"] for a in by_contact] == [newer["id"], older["id"]]
    assert by_contact[0]["contact_name"] == "Grace Liu"
    assert by_contact[0]["deal_name"] == "Warehouse rollout"
    assert by_contact[0]["organization_name"] == "Northwind Ltd"

    by_deal = client.get(f"/api/activities?deal_id={deal['id']}").json()
    assert [a["id"] for a in by_deal] == [same_time["id"], newer["id"]]


def test_marking_done(client, make_contact, make_activity):
    activity = make_activity(contact_id=make_contact()["id"], follow_up_date="2026-12-01")
    # Mark done sends no version (spec 2.1h).
    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True
    assert done["follow_up_date"] == "2026-12-01"


def test_editing_keeps_at_least_one_link(client, make_contact, make_deal, make_activity):
    contact = make_contact()
    deal = make_deal()
    activity = make_activity(contact_id=contact["id"], deal_id=deal["id"])
    assert (
        edit(client, f"/api/activities/{activity['id']}", {"contact_id": None}).status_code == 200
    )
    response = edit(client, f"/api/activities/{activity['id']}", {"deal_id": None})
    assert response.status_code == 422
    assert response.json()["detail"] == "Link the activity to a contact, a deal or both."


def test_patch_and_delete_on_a_stage_change_give_409(client, make_deal):
    deal = make_deal(stage="new")
    edit(client, f"/api/deals/{deal['id']}", {"stage": "qualified"})
    entry = client.get(f"/api/activities?deal_id={deal['id']}").json()[0]
    assert entry["type"] == "stage_change"

    patched = edit(client, f"/api/activities/{entry['id']}", {"description": "Edited"})
    assert patched.status_code == 409
    assert patched.json() == {"detail": LOCKED}
    deleted = remove(client, f"/api/activities/{entry['id']}")
    assert deleted.status_code == 409
    assert deleted.json() == {"detail": LOCKED}
    assert (
        client.get(f"/api/activities/{entry['id']}").json()["description"]
        == "Moved from New to Qualified"
    )


def test_deleting_a_note(client, make_contact, make_activity):
    activity = make_activity(contact_id=make_contact()["id"])
    assert client.get(f"/api/activities/{activity['id']}/delete-impact").json() == {}
    assert remove(client, f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404
    again = client.delete(f"/api/activities/{activity['id']}", params={"version": 1})
    assert again.status_code == 404


def test_a_patch_beyond_done_or_a_delete_needs_the_version(client, make_contact, make_activity):
    activity = make_activity(contact_id=make_contact()["id"])
    path = f"/api/activities/{activity['id']}"
    patched = client.patch(path, json={"description": "Edited"})
    deleted = client.delete(path)
    for response in (patched, deleted):
        assert response.status_code == 422
        assert response.json()["errors"] == [
            {"field": "version", "message": "Version is required."}
        ]


def test_the_list_carries_who_added_and_last_changed_each_one(
    client, client_as, make_contact, make_activity
):
    contact = make_contact()
    activity = make_activity(contact_id=contact["id"])
    jordan = client_as("Jordan Blake", "jordan.blake@example.com")
    edit(jordan, f"/api/activities/{activity['id']}", {"description": "Edited"})
    [listed] = client.get(f"/api/activities?contact_id={contact['id']}").json()
    assert (listed["created_by_name"], listed["updated_by_name"], listed["version"]) == (
        "Alex Morgan",
        "Jordan Blake",
        2,
    )
