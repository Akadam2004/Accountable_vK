"""Every GET endpoint answers in under 100ms on the sample data, with the sign-in checked
on each call (spec N5)."""

import statistics
import time
from functools import partial

import pytest
from fastapi.testclient import TestClient

LIMIT_SECONDS = 0.100


def median_of_five_warm_sends(send, label) -> float:
    """`send` makes one call and returns its response."""
    assert send().status_code == 200, label  # warm up
    timings = []
    for _ in range(5):
        start = time.perf_counter()
        response = send()
        timings.append(time.perf_counter() - start)
        assert response.status_code == 200, label
    return statistics.median(timings)


def median_of_five_warm_calls(client, path) -> float:
    return median_of_five_warm_sends(partial(client.get, path), path)


def slow_calls(calls: dict) -> dict[str, float]:
    """The label and median milliseconds of each call that isn't under the limit."""
    medians = {label: median_of_five_warm_sends(send, label) for label, send in calls.items()}
    return {label: round(m * 1000, 1) for label, m in medians.items() if m >= LIMIT_SECONDS}


@pytest.fixture
def paths(seeded_client):
    deal = next(
        d for d in seeded_client.get("/api/deals").json() if d["name"] == "Compliance module"
    )
    contact = next(
        c for c in seeded_client.get("/api/contacts").json() if c["name"] == "James Whitaker"
    )
    org_id = contact["organization_id"]
    activity = seeded_client.get(f"/api/activities?contact_id={contact['id']}").json()[0]
    return [
        "/api/health",
        "/api/me",
        "/api/dashboard",
        "/api/organizations",
        f"/api/organizations/{org_id}",
        f"/api/organizations/{org_id}/delete-impact",
        "/api/contacts",
        f"/api/contacts/{contact['id']}",
        f"/api/contacts/{contact['id']}/delete-impact",
        "/api/deals",
        f"/api/deals/{deal['id']}",
        f"/api/deals/{deal['id']}/delete-impact",
        "/api/activities",
        f"/api/activities?contact_id={contact['id']}",
        f"/api/activities?deal_id={deal['id']}",
        f"/api/activities/{activity['id']}",
        f"/api/activities/{activity['id']}/delete-impact",
        "/api/search?q=a",
    ]


@pytest.fixture
def signed_in(seeded_client, make_token):
    """Signed in as Supabase signs people in, so every call checks a token's signature."""
    return TestClient(seeded_client.app, headers={"Authorization": f"Bearer {make_token()}"})


def test_every_get_endpoint_answers_in_under_100ms(signed_in, paths):
    slow = slow_calls({path: partial(signed_in.get, path) for path in paths})
    assert slow == {}, f"median milliseconds over the limit: {slow}"


def test_exporting_every_contact_and_all_data_answer_in_under_100ms(signed_in):
    ids = [c["id"] for c in signed_in.get("/api/contacts").json()]
    slow = slow_calls(
        {
            "every contact": partial(signed_in.post, "/api/export/contacts", json={"ids": ids}),
            "all data": partial(signed_in.get, "/api/export"),
        }
    )
    assert slow == {}, f"median milliseconds over the limit: {slow}"
