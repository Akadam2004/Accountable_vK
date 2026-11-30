"""Every GET endpoint answers in under 100ms on the sample data (spec N5)."""

import statistics
import time

import pytest

LIMIT_SECONDS = 0.100


def median_of_five_warm_calls(client, path) -> float:
    assert client.get(path).status_code == 200, path  # warm up
    timings = []
    for _ in range(5):
        start = time.perf_counter()
        response = client.get(path)
        timings.append(time.perf_counter() - start)
        assert response.status_code == 200, path
    return statistics.median(timings)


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
    ]


def test_every_get_endpoint_answers_in_under_100ms(seeded_client, paths):
    slow = {}
    for path in paths:
        median = median_of_five_warm_calls(seeded_client, path)
        if median >= LIMIT_SECONDS:
            slow[path] = round(median * 1000, 1)
    assert slow == {}, f"median milliseconds over the limit: {slow}"
