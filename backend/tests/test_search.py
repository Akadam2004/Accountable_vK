"""Search finds any organization, contact or deal by part of its name (spec 2.9, A12)."""

from backend.tests.helpers import edit
from backend.tests.test_speed import LIMIT_SECONDS, median_of_five_warm_calls


def search(client, q: str) -> dict:
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    return response.json()


def names(group: dict) -> list[str]:
    return [result["name"] for result in group["results"]]


def test_it_finds_each_kind_by_part_of_a_name_in_any_case(
    make_org, make_contact, make_deal, client
):
    make_org(name="Northwind Ltd")
    make_contact(name="Grace Northcott")
    make_deal(name="NORTH region rollout")
    make_org(name="Fabrikam")

    found = search(client, "nOrTh")
    assert names(found["organizations"]) == ["Northwind Ltd"]
    assert names(found["contacts"]) == ["Grace Northcott"]
    assert names(found["deals"]) == ["NORTH region rollout"]


def test_accented_capitals_find_accented_names(make_contact, client):
    """Python lower-cases both sides, so "ÉMILE" finds "Émile" on either database (C20)."""
    make_contact(name="Émile Laurent")
    assert names(search(client, "ÉMILE")["contacts"]) == ["Émile Laurent"]


def test_percent_and_underscore_match_only_themselves(make_org, client):
    make_org(name="100% Growth")
    make_org(name="Growth_Labs")
    make_org(name="Growth Partners")

    assert names(search(client, "%")["organizations"]) == ["100% Growth"]
    assert names(search(client, "h_l")["organizations"]) == ["Growth_Labs"]


def test_spaces_at_either_end_are_ignored(make_org, client):
    make_org(name="Northwind Ltd")
    assert names(search(client, "  wind  ")["organizations"]) == ["Northwind Ltd"]


def test_only_spaces_finds_nothing(make_org, client):
    make_org(name="Northwind Ltd")
    assert search(client, "   ")["organizations"] == {"total": 0, "results": []}


def test_names_that_start_with_it_come_first_then_the_rest_alphabetically(make_org, client):
    for name in ["Westgate", "Gatehouse", "Agate Studio", "gateway", "Tollgate"]:
        make_org(name=name)
    assert names(search(client, "gate")["organizations"]) == [
        "Gatehouse",
        "gateway",
        "Agate Studio",
        "Tollgate",
        "Westgate",
    ]


def test_it_returns_up_to_five_of_each_kind_with_the_total(make_contact, client):
    for i in range(7):
        make_contact(name=f"Sam Rivera {i}")
    contacts = search(client, "rivera")["contacts"]
    assert contacts["total"] == 7
    assert names(contacts) == [f"Sam Rivera {i}" for i in range(5)]


def test_each_result_has_what_tells_it_apart(make_org, make_contact, make_deal, client):
    org = make_org(name="Northwind Ltd", industry="Logistics")
    make_contact(name="Grace Liu", organization_id=org["id"])
    make_contact(name="Grace Hopper")
    make_deal(name="Grace rollout", organization_id=org["id"], stage="proposal")

    assert search(client, "northwind")["organizations"]["results"] == [
        {"id": org["id"], "name": "Northwind Ltd", "industry": "Logistics"}
    ]
    found = search(client, "grace")
    assert [(r["name"], r["organization_name"]) for r in found["contacts"]["results"]] == [
        ("Grace Hopper", None),
        ("Grace Liu", "Northwind Ltd"),
    ]
    [deal] = found["deals"]["results"]
    assert deal["organization_name"] == "Northwind Ltd"
    assert deal["stage"] == "proposal"


def test_it_searches_names_only(make_org, make_contact, client):
    make_org(name="Fabrikam", industry="Northern logistics", notes="North office")
    make_contact(name="Grace Liu", email="grace@north.com", job_title="North lead")
    found = search(client, "north")
    assert found["organizations"]["total"] == 0
    assert found["contacts"]["total"] == 0


def test_a_renamed_record_is_found_by_its_new_name(make_org, client):
    org = make_org(name="Northwind Ltd")
    edit(client, f"/api/organizations/{org['id']}", {"name": "Southwind Ltd"})
    assert search(client, "north")["organizations"]["total"] == 0
    assert names(search(client, "SOUTH")["organizations"]) == ["Southwind Ltd"]


def test_no_match_gives_three_empty_groups(seeded_client):
    empty = {"total": 0, "results": []}
    assert search(seeded_client, "zeta") == {
        "organizations": empty,
        "contacts": empty,
        "deals": empty,
    }


def test_it_needs_sign_in(anonymous_client):
    assert anonymous_client.get("/api/search", params={"q": "a"}).status_code == 401


def test_it_answers_in_under_100ms_on_the_sample_data(seeded_client):
    """A one-letter search matches the most names (N5)."""
    assert search(seeded_client, "a")["contacts"]["total"] > 5
    assert median_of_five_warm_calls(seeded_client, "/api/search?q=a") < LIMIT_SECONDS
