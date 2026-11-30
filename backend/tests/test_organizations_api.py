from datetime import datetime

from backend import clock


def test_create_read_update_and_delete(client, make_org):
    created = make_org(
        name="  Northwind Ltd  ",
        website="northwind.com",
        industry="Wholesale",
        notes="Two warehouses.",
    )
    assert created["name"] == "Northwind Ltd"
    assert created["website"] == "northwind.com"
    assert created["industry"] == "Wholesale"

    fetched = client.get(f"/api/organizations/{created['id']}").json()
    assert fetched["name"] == "Northwind Ltd"
    assert fetched["contacts"] == [] and fetched["deals"] == []

    updated = client.patch(
        f"/api/organizations/{created['id']}", json={"industry": "Logistics"}
    ).json()
    assert updated["industry"] == "Logistics"
    assert updated["name"] == "Northwind Ltd", "fields that weren't sent stay as they were"

    assert client.delete(f"/api/organizations/{created['id']}").status_code == 204
    assert client.get(f"/api/organizations/{created['id']}").status_code == 404


def test_created_and_updated_times(client, make_org, monkeypatch):
    monkeypatch.setattr(clock, "now", lambda: datetime(2026, 11, 30, 9, 0))
    created = make_org()
    assert created["created_at"] == "2026-11-30T09:00:00"
    assert created["updated_at"] == "2026-11-30T09:00:00"

    monkeypatch.setattr(clock, "now", lambda: datetime(2026, 11, 30, 10, 30))
    updated = client.patch(f"/api/organizations/{created['id']}", json={"notes": "Called."}).json()
    assert updated["created_at"] == "2026-11-30T09:00:00"
    assert updated["updated_at"] == "2026-11-30T10:30:00"


def test_a_blank_name_gives_422_with_its_field(client):
    for body in ({"name": "   "}, {"name": ""}, {}):
        response = client.post("/api/organizations", json=body)
        assert response.status_code == 422
        assert response.json() == {
            "detail": "Name is required.",
            "errors": [{"field": "name", "message": "Name is required."}],
        }


def test_patch_refuses_a_null_name(client, make_org):
    org = make_org()
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert response.status_code == 422
    assert response.json()["detail"] == "Name is required."


def test_a_bad_website_gives_422_and_an_empty_one_is_allowed(client):
    bad = client.post("/api/organizations", json={"name": "A", "website": "not a website"})
    assert bad.status_code == 422
    assert bad.json()["errors"] == [
        {"field": "website", "message": "Enter a website like company.com."}
    ]

    empty = client.post("/api/organizations", json={"name": "A", "website": "  "})
    assert empty.status_code == 201
    assert empty.json()["website"] is None


def test_a_number_where_text_belongs_gives_422(client):
    for field in ("industry", "website"):
        response = client.post("/api/organizations", json={"name": "A", field: 5})
        assert response.status_code == 422
        label = field.capitalize()
        assert response.json()["errors"] == [{"field": field, "message": f"{label} must be text."}]

    full = client.post(
        "/api/organizations", json={"name": "B", "website": "https://www.b.co.uk/about"}
    )
    assert full.status_code == 201


def test_the_list_counts_contacts_deals_and_open_value(client, make_org, make_contact, make_deal):
    north = make_org(name="Northwind Ltd")
    empty = make_org(name="Alder & Finch")
    make_contact(name="Grace", organization_id=north["id"])
    make_contact(name="Peter", organization_id=north["id"])
    make_deal(name="Open one", stage="proposal", value=40000, organization_id=north["id"])
    make_deal(name="Open two", stage="new", value=2000, organization_id=north["id"])
    make_deal(name="Won", stage="won", value=9000, organization_id=north["id"])
    make_deal(name="Lost", stage="lost", value=5000, organization_id=north["id"])

    listed = {o["name"]: o for o in client.get("/api/organizations").json()}
    assert listed["Northwind Ltd"]["contact_count"] == 2
    assert listed["Northwind Ltd"]["deal_count"] == 4
    assert listed["Northwind Ltd"]["open_value"] == 42000
    alder = listed["Alder & Finch"]
    assert (alder["id"], alder["contact_count"], alder["deal_count"], alder["open_value"]) == (
        empty["id"],
        0,
        0,
        0,
    )


def test_the_detail_includes_contacts_and_deals(client, make_org, make_contact, make_deal):
    org = make_org()
    contact = make_contact(name="Grace Liu", organization_id=org["id"], status="customer")
    make_deal(
        name="Pilot", stage="won", value=29000, organization_id=org["id"], contact_id=contact["id"]
    )
    make_deal(name="Rollout", stage="qualified", value=42000, organization_id=org["id"])

    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in detail["contacts"]] == ["Grace Liu"]
    assert detail["contacts"][0]["status"] == "customer"
    assert [d["name"] for d in detail["deals"]] == ["Rollout", "Pilot"], "in stage order"
    assert detail["deals"][1]["contact_name"] == "Grace Liu"


def test_delete_impact_counts(client, make_org, make_contact, make_deal):
    org = make_org()
    for name in ("A", "B", "C", "D"):
        make_contact(name=name, organization_id=org["id"])
    make_deal(organization_id=org["id"])
    make_deal(organization_id=org["id"])
    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json() == {
        "contacts": 4,
        "deals": 2,
    }


def test_deleting_keeps_contacts_and_deals_with_no_organization(
    client, make_org, make_contact, make_deal
):
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    deal = make_deal(organization_id=org["id"], contact_id=contact["id"])

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    kept_contact = client.get(f"/api/contacts/{contact['id']}").json()
    kept_deal = client.get(f"/api/deals/{deal['id']}").json()
    assert kept_contact["organization_id"] is None
    assert kept_contact["organization"] is None
    assert kept_deal["organization_id"] is None
    assert kept_deal["contact_id"] == contact["id"]


def test_a_missing_id_gives_404(client):
    for method, path in (
        ("get", "/api/organizations/999"),
        ("patch", "/api/organizations/999"),
        ("delete", "/api/organizations/999"),
        ("get", "/api/organizations/999/delete-impact"),
    ):
        kwargs = {"json": {"name": "X"}} if method == "patch" else {}
        response = getattr(client, method)(path, **kwargs)
        assert response.status_code == 404, path
        assert response.json() == {"detail": "That organization doesn't exist."}
