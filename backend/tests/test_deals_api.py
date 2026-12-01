from datetime import date

import pytest
from sqlalchemy import select

from backend import db
from backend.tests.helpers import edit, remove


def stage_changes(client, deal_id):
    return [
        a
        for a in client.get(f"/api/activities?deal_id={deal_id}").json()
        if a["type"] == "stage_change"
    ]


def test_create_read_update_and_delete(client, make_org, make_contact, make_deal):
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    created = make_deal(
        name="Warehouse rollout",
        stage="qualified",
        value=42000,
        close_date="2026-12-18",
        organization_id=org["id"],
        contact_id=contact["id"],
    )
    assert created["value"] == 42000
    assert created["close_date"] == "2026-12-18"

    fetched = client.get(f"/api/deals/{created['id']}").json()
    assert fetched["organization"] == {"id": org["id"], "name": "Northwind Ltd"}
    assert fetched["contact"]["name"] == "Grace Liu"

    updated = edit(client, f"/api/deals/{created['id']}", {"value": 45000}).json()
    assert updated["value"] == 45000
    assert updated["stage"] == "qualified"

    assert remove(client, f"/api/deals/{created['id']}").status_code == 204
    assert client.get(f"/api/deals/{created['id']}").status_code == 404


def test_name_stage_and_value_are_required(client):
    response = client.post("/api/deals", json={})
    assert response.status_code == 422
    assert response.json()["errors"] == [
        {"field": "name", "message": "Name is required."},
        {"field": "stage", "message": "Stage is required."},
        {"field": "value", "message": "Value is required."},
    ]


def test_a_negative_value_and_a_probability_of_101_give_422(client):
    negative = client.post("/api/deals", json={"name": "A", "stage": "new", "value": -1})
    assert negative.status_code == 422
    assert negative.json()["errors"] == [
        {"field": "value", "message": "Enter a whole number of dollars, 0 or more."}
    ]

    too_likely = client.post(
        "/api/deals", json={"name": "A", "stage": "new", "value": 1, "probability": 101}
    )
    assert too_likely.status_code == 422
    assert too_likely.json()["errors"] == [
        {"field": "probability", "message": "Enter a whole number from 0 to 100."}
    ]

    fraction = client.post("/api/deals", json={"name": "A", "stage": "new", "value": 10.5})
    assert fraction.status_code == 422


def test_an_unknown_stage_gives_422(client):
    response = client.post("/api/deals", json={"name": "A", "stage": "maybe", "value": 1})
    assert response.json()["errors"] == [
        {"field": "stage", "message": "Choose a stage from the list."}
    ]


def test_a_new_deal_takes_its_stages_probability_and_goes_to_the_bottom(make_deal):
    first = make_deal(name="First", stage="proposal")
    second = make_deal(name="Second", stage="proposal")
    other = make_deal(name="Other column", stage="new")
    assert first["probability"] == 50
    assert (first["position"], second["position"]) == (0, 1)
    assert other["position"] == 0
    assert make_deal(stage="proposal", probability=65)["probability"] == 65


def test_a_deal_created_at_won_gets_todays_date(make_deal, fixed_today):
    won = make_deal(stage="won")
    assert won["close_date"] == fixed_today.isoformat()
    assert won["probability"] == 100
    assert make_deal(stage="won", close_date="2026-10-01")["close_date"] == "2026-10-01"


class TestAClosedDealsDate:
    """Spec 2.1g: a won or lost deal can't close after today."""

    def test_creating_one_closed_after_today_is_refused(self, client, fixed_today):
        for stage in ("won", "lost"):
            response = client.post(
                "/api/deals",
                json={"name": "Pilot", "stage": stage, "value": 1000, "close_date": "2026-12-01"},
            )
            assert response.status_code == 422
            assert response.json()["errors"] == [
                {"field": "close_date", "message": "A won or lost deal can't close after today."}
            ]

    def test_today_and_earlier_are_fine(self, make_deal, fixed_today):
        assert make_deal(stage="won", close_date="2026-11-30")["close_date"] == "2026-11-30"
        assert make_deal(stage="lost", close_date="2026-06-01")["close_date"] == "2026-06-01"

    def test_an_open_deal_can_still_expect_to_close_later(self, make_deal, fixed_today):
        assert make_deal(stage="negotiation", close_date="2027-02-01")["close_date"] == "2027-02-01"

    def test_winning_one_with_a_later_date_is_refused_and_changes_nothing(
        self, client, make_deal, fixed_today
    ):
        deal = make_deal(stage="proposal", close_date="2026-12-20")
        response = edit(
            client, f"/api/deals/{deal['id']}", {"stage": "won", "close_date": "2026-12-20"}
        )
        assert response.status_code == 422
        assert response.json()["detail"] == "A won or lost deal can't close after today."
        after = client.get(f"/api/deals/{deal['id']}").json()
        assert after["stage"] == "proposal"
        assert stage_changes(client, deal["id"]) == []

    def test_moving_a_won_deals_date_later_is_refused(self, client, make_deal, fixed_today):
        deal = make_deal(stage="won")
        response = edit(client, f"/api/deals/{deal['id']}", {"close_date": "2026-12-02"})
        assert response.status_code == 422

    def test_clearing_a_closed_deals_date_is_refused(self, client, make_deal, fixed_today):
        for stage in ("won", "lost"):
            deal = make_deal(stage=stage)
            response = edit(client, f"/api/deals/{deal['id']}", {"close_date": None})
            assert response.status_code == 422
            assert response.json()["errors"] == [
                {"field": "close_date", "message": "A won or lost deal needs the day it closed."}
            ]

    def test_winning_one_with_the_date_cleared_is_refused_and_changes_nothing(
        self, client, make_deal, fixed_today
    ):
        deal = make_deal(stage="negotiation")
        response = edit(client, f"/api/deals/{deal['id']}", {"stage": "won", "close_date": None})
        assert response.status_code == 422
        assert client.get(f"/api/deals/{deal['id']}").json()["stage"] == "negotiation"
        assert stage_changes(client, deal["id"]) == []

    def test_creating_one_with_no_date_still_gets_today(self, client, fixed_today):
        body = {"name": "Pilot", "stage": "won", "value": 1000, "close_date": None}
        assert client.post("/api/deals", json=body).json()["close_date"] == "2026-11-30"

    def test_an_open_deal_can_have_no_date(self, client, make_deal, fixed_today):
        deal = make_deal(stage="proposal", close_date="2026-12-20")
        assert (
            edit(client, f"/api/deals/{deal['id']}", {"close_date": None}).json()["close_date"]
            is None
        )

    def test_reopening_keeps_a_later_expected_date_allowed(self, client, make_deal, fixed_today):
        deal = make_deal(stage="won")
        updated = edit(
            client, f"/api/deals/{deal['id']}", {"stage": "negotiation", "close_date": "2027-01-10"}
        ).json()
        assert (updated["stage"], updated["close_date"]) == ("negotiation", "2027-01-10")


def test_creating_a_deal_adds_no_stage_change(client, make_deal):
    for stage in ("new", "negotiation", "won", "lost"):
        deal = make_deal(stage=stage)
        assert stage_changes(client, deal["id"]) == []


def test_a_deal_created_at_lost_has_reached_new(make_deal):
    assert make_deal(stage="lost")["furthest_stage"] == "new"
    assert make_deal(stage="negotiation")["furthest_stage"] == "negotiation"


class TestPatchingTheStage:
    def test_without_a_probability_takes_the_default(self, client, make_deal):
        deal = make_deal(stage="proposal", probability=60)
        updated = edit(client, f"/api/deals/{deal['id']}", {"stage": "negotiation"}).json()
        assert updated["probability"] == 75

    def test_with_a_probability_keeps_it(self, client, make_deal):
        deal = make_deal(stage="proposal")
        updated = edit(
            client, f"/api/deals/{deal['id']}", {"stage": "negotiation", "probability": 60}
        ).json()
        assert updated["probability"] == 60

    def test_to_lost_sets_todays_date(self, client, make_deal, fixed_today):
        deal = make_deal(stage="proposal", close_date="2027-01-15")
        updated = edit(client, f"/api/deals/{deal['id']}", {"stage": "lost"}).json()
        assert updated["close_date"] == fixed_today.isoformat()
        assert updated["probability"] == 0

    def test_to_lost_with_a_date_keeps_that_date(self, client, make_deal, fixed_today):
        deal = make_deal(stage="proposal")
        updated = edit(
            client, f"/api/deals/{deal['id']}", {"stage": "lost", "close_date": "2026-11-20"}
        ).json()
        assert updated["close_date"] == "2026-11-20"

    def test_adds_one_entry(self, client, make_deal, fixed_today):
        deal = make_deal(stage="proposal")
        edit(client, f"/api/deals/{deal['id']}", {"stage": "negotiation"})
        entries = stage_changes(client, deal["id"])
        assert len(entries) == 1
        assert entries[0]["description"] == "Moved from Proposal to Negotiation"
        assert (entries[0]["from_stage"], entries[0]["to_stage"]) == ("proposal", "negotiation")
        assert entries[0]["occurred_at"] == "2026-11-30T12:00:00"
        assert entries[0]["contact_id"] is None

    def test_an_unchanged_stage_adds_none(self, client, make_deal):
        deal = make_deal(stage="proposal")
        edit(client, f"/api/deals/{deal['id']}", {"stage": "proposal", "name": "Renamed"})
        assert stage_changes(client, deal["id"]) == []

    def test_goes_to_the_bottom_of_the_new_column(self, client, make_deal):
        make_deal(name="Already there", stage="negotiation")
        first = make_deal(name="Moving", stage="proposal")
        stays = make_deal(name="Stays", stage="proposal")
        updated = edit(client, f"/api/deals/{first['id']}", {"stage": "negotiation"}).json()
        assert updated["position"] == 1
        assert client.get(f"/api/deals/{stays['id']}").json()["position"] == 0, (
            "the old column is renumbered"
        )

    def test_furthest_stage_is_updated(self, client, make_deal):
        deal = make_deal(stage="new")
        assert (
            edit(client, f"/api/deals/{deal['id']}", {"stage": "won"}).json()["furthest_stage"]
            == "won"
        )
        assert (
            edit(client, f"/api/deals/{deal['id']}", {"stage": "lost"}).json()["furthest_stage"]
            == "won"
        )

    def test_a_blank_probability_takes_the_stages(self, client, make_deal):
        deal = make_deal(stage="proposal", probability=65)
        assert (
            edit(client, f"/api/deals/{deal['id']}", {"probability": None}).json()["probability"]
            == 50
        )


def test_deleting_removes_stage_changes_and_activities_linked_only_to_it(
    client, make_contact, make_deal, make_activity
):
    contact = make_contact()
    deal = make_deal(stage="new", contact_id=contact["id"])
    edit(client, f"/api/deals/{deal['id']}", {"stage": "qualified"})
    only_deal = make_activity(deal_id=deal["id"], description="Only the deal")
    both = make_activity(deal_id=deal["id"], contact_id=contact["id"], description="Both")

    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {
        "activities_deleted": 1,
        "stage_changes": 1,
        "activities_kept": 1,
    }
    assert remove(client, f"/api/deals/{deal['id']}").status_code == 204

    remaining = client.get("/api/activities").json()
    assert [a["id"] for a in remaining] == [both["id"]]
    assert remaining[0]["deal_id"] is None
    assert remaining[0]["contact_id"] == contact["id"]
    assert only_deal["id"] not in {a["id"] for a in remaining}


def test_deleting_renumbers_its_column(client, make_deal):
    first = make_deal(name="A", stage="proposal")
    make_deal(name="B", stage="proposal")
    make_deal(name="C", stage="proposal")
    remove(client, f"/api/deals/{first['id']}")
    positions = {d["name"]: d["position"] for d in client.get("/api/deals").json()}
    assert positions == {"B": 0, "C": 1}


def test_the_list_is_in_stage_then_position_order_with_names(
    client, make_org, make_contact, make_deal
):
    org = make_org(name="Elmstead Bank")
    contact = make_contact(name="James Whitaker", organization_id=org["id"])
    make_deal(name="Won one", stage="won")
    make_deal(
        name="Proposal one", stage="proposal", organization_id=org["id"], contact_id=contact["id"]
    )
    make_deal(name="New two", stage="new")
    make_deal(name="Proposal two", stage="proposal")
    make_deal(name="Lost one", stage="lost")
    make_deal(name="New three", stage="new")

    listed = client.get("/api/deals").json()
    assert [d["name"] for d in listed] == [
        "New two",
        "New three",
        "Proposal one",
        "Proposal two",
        "Won one",
        "Lost one",
    ]
    proposal = listed[2]
    assert (proposal["organization_name"], proposal["contact_name"]) == (
        "Elmstead Bank",
        "James Whitaker",
    )


@pytest.mark.parametrize("field, value", [("organization_id", 999), ("contact_id", 999)])
def test_a_missing_link_gives_422(client, field, value):
    response = client.post(
        "/api/deals", json={"name": "A", "stage": "new", "value": 1, field: value}
    )
    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == field


def test_a_missing_id_gives_404(client):
    assert client.get("/api/deals/999").json() == {"detail": "That deal doesn't exist."}
    assert client.patch("/api/deals/999", json={"value": 1, "version": 1}).status_code == 404
    assert client.delete("/api/deals/999", params={"version": 1}).status_code == 404
    assert client.get("/api/deals/999/delete-impact").status_code == 404


def test_close_dates_are_plain_dates(make_deal):
    deal = make_deal(close_date="2026-03-12")
    assert date.fromisoformat(deal["close_date"]) == date(2026, 3, 12)


def test_a_stage_change_is_added_by_whoever_changed_the_stage(client, client_as, make_deal):
    """Spec 2.2.4 and U7."""
    deal = make_deal(stage="proposal")
    jordan = client_as("Jordan Blake", "jordan.blake@example.com")
    edit(jordan, f"/api/deals/{deal['id']}", {"stage": "negotiation"})
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "after_id": None})
    entries = client.get(f"/api/activities?deal_id={deal['id']}").json()
    assert [(e["description"], e["created_by_name"]) for e in entries] == [
        ("Moved from Negotiation to Won", "Alex Morgan"),
        ("Moved from Proposal to Negotiation", "Jordan Blake"),
    ]


def test_a_names_lower_case_copy_is_saved_on_create_and_rename(client, make_deal, engine):
    """Search matches it (spec C20)."""

    def lower_name(deal_id):
        with engine.connect() as conn:
            query = select(db.deals.c.name_lower).where(db.deals.c.id == deal_id)
            return conn.execute(query).scalar_one()

    deal = make_deal(name="Émile's ROLLOUT")
    assert lower_name(deal["id"]) == "émile's rollout"
    edit(client, f"/api/deals/{deal['id']}", {"name": "Second Phase"})
    assert lower_name(deal["id"]) == "second phase"
