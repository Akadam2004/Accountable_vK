from backend.tests.helpers import edit, remove


def test_create_read_update_and_delete(client, make_org, make_contact):
    org = make_org()
    created = make_contact(
        name="Grace Liu",
        email="grace@northwind.com",
        phone="(415) 555-0107",
        job_title="Head of Operations",
        organization_id=org["id"],
        status="customer",
    )
    assert created["email"] == "grace@northwind.com"
    assert created["organization_name"] == "Northwind Ltd"

    fetched = client.get(f"/api/contacts/{created['id']}").json()
    assert fetched["organization"] == {"id": org["id"], "name": "Northwind Ltd"}

    updated = edit(
        client, f"/api/contacts/{created['id']}", {"status": "qualified", "phone": ""}
    ).json()
    assert updated["status"] == "qualified"
    assert updated["phone"] is None
    assert updated["job_title"] == "Head of Operations"

    assert remove(client, f"/api/contacts/{created['id']}").status_code == 204
    assert client.get(f"/api/contacts/{created['id']}").status_code == 404


def test_status_defaults_to_lead(make_contact):
    assert make_contact()["status"] == "lead"


def test_an_unknown_status_gives_422(client, make_contact):
    response = client.post("/api/contacts", json={"name": "A", "status": "vip"})
    assert response.status_code == 422
    assert response.json()["errors"] == [
        {"field": "status", "message": "Choose a status from the list."}
    ]

    contact = make_contact()
    assert edit(client, f"/api/contacts/{contact['id']}", {"status": None}).status_code == 422


def test_a_bad_email_gives_422_and_an_empty_one_is_allowed(client):
    response = client.post("/api/contacts", json={"name": "A", "email": "grace@"})
    assert response.status_code == 422
    assert response.json() == {
        "detail": "Enter an email address like name@company.com.",
        "errors": [{"field": "email", "message": "Enter an email address like name@company.com."}],
    }
    assert client.post("/api/contacts", json={"name": "A", "email": ""}).json()["email"] is None


def test_a_missing_organization_gives_422(client):
    response = client.post("/api/contacts", json={"name": "A", "organization_id": 999})
    assert response.status_code == 422
    assert response.json()["errors"] == [
        {"field": "organization_id", "message": "That organization doesn't exist."}
    ]


def test_the_list_includes_the_organization_name(client, make_org, make_contact):
    org = make_org(name="Kestrel Energy")
    make_contact(name="Arjun Mehta", organization_id=org["id"])
    make_contact(name="Elena Vasquez")
    listed = {c["name"]: c for c in client.get("/api/contacts").json()}
    assert listed["Arjun Mehta"]["organization_name"] == "Kestrel Energy"
    assert listed["Elena Vasquez"]["organization_name"] is None


def test_the_detail_includes_the_deals_it_is_the_main_contact_for(
    client, make_org, make_contact, make_deal
):
    org = make_org()
    contact = make_contact()
    make_deal(name="Rollout", contact_id=contact["id"], organization_id=org["id"])
    make_deal(name="Someone else's")
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert [d["name"] for d in detail["deals"]] == ["Rollout"]
    assert detail["deals"][0]["organization_name"] == "Northwind Ltd"


class TestDeleting:
    def setup_records(self, make_contact, make_deal, make_activity):
        contact = make_contact()
        deal = make_deal(contact_id=contact["id"])
        only_contact = make_activity(contact_id=contact["id"], description="Only the contact")
        both = make_activity(contact_id=contact["id"], deal_id=deal["id"], description="Both")
        return contact, deal, only_contact, both

    def test_removes_activities_linked_only_to_the_contact(
        self, client, make_contact, make_deal, make_activity
    ):
        contact, _deal, only_contact, _both = self.setup_records(
            make_contact, make_deal, make_activity
        )
        assert remove(client, f"/api/contacts/{contact['id']}").status_code == 204
        assert client.get(f"/api/activities/{only_contact['id']}").status_code == 404

    def test_keeps_activities_also_linked_to_a_deal(
        self, client, make_contact, make_deal, make_activity
    ):
        contact, deal, _only, both = self.setup_records(make_contact, make_deal, make_activity)
        remove(client, f"/api/contacts/{contact['id']}")
        kept = client.get(f"/api/activities/{both['id']}").json()
        assert kept["contact_id"] is None
        assert kept["deal_id"] == deal["id"]

    def test_keeps_its_deals_with_no_main_contact(
        self, client, make_contact, make_deal, make_activity
    ):
        contact, deal, _only, _both = self.setup_records(make_contact, make_deal, make_activity)
        remove(client, f"/api/contacts/{contact['id']}")
        kept = client.get(f"/api/deals/{deal['id']}").json()
        assert kept["contact_id"] is None
        assert kept["contact"] is None

    def test_the_delete_impact_matches_what_the_delete_does(
        self, client, make_contact, make_deal, make_activity
    ):
        contact, _deal, _only, _both = self.setup_records(make_contact, make_deal, make_activity)
        make_activity(contact_id=contact["id"], description="Another only")
        make_deal(name="Second", contact_id=contact["id"])
        impact = client.get(f"/api/contacts/{contact['id']}/delete-impact").json()
        assert impact == {"activities_deleted": 2, "activities_kept": 1, "deals": 2}

        before = len(client.get("/api/activities").json())
        remove(client, f"/api/contacts/{contact['id']}")
        assert len(client.get("/api/activities").json()) == before - impact["activities_deleted"]
        deals = client.get("/api/deals").json()
        assert sum(1 for d in deals if d["contact_id"] is None) == impact["deals"]


def test_a_missing_id_gives_404(client):
    assert client.get("/api/contacts/999").json() == {"detail": "That contact doesn't exist."}
    assert client.patch("/api/contacts/999", json={"name": "A", "version": 1}).status_code == 404
    assert client.delete("/api/contacts/999", params={"version": 1}).status_code == 404
    assert client.get("/api/contacts/999/delete-impact").status_code == 404


def test_a_patch_or_delete_needs_the_version(client, make_contact):
    record = make_contact()
    patched = client.patch(f"/api/contacts/{record['id']}", json={"phone": "555 0100"})
    deleted = client.delete(f"/api/contacts/{record['id']}")
    for response in (patched, deleted):
        assert response.status_code == 422
        assert response.json()["errors"] == [
            {"field": "version", "message": "Version is required."}
        ]


def test_the_list_carries_who_added_and_last_changed_each_one(client, client_as, make_contact):
    record = make_contact()
    edit(
        client_as("Jordan Blake", "jordan.blake@example.com"),
        f"/api/contacts/{record['id']}",
        {"phone": "555 0100"},
    )
    [listed] = [r for r in client.get("/api/contacts").json() if r["id"] == record["id"]]
    assert (listed["created_by_name"], listed["updated_by_name"], listed["version"]) == (
        "Alex Morgan",
        "Jordan Blake",
        2,
    )
