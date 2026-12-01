from datetime import date, datetime, timedelta
from itertools import count

import pytest

from backend.crm.dashboard import figures, twelve_months, window_start
from backend.crm.stages import DEFAULT_PROBABILITY, STAGE_RANK

TODAY = date(2026, 11, 30)
_ids = count(1)


def deal(stage, value, close=None, created=date(2026, 6, 1), furthest=None, probability=None):
    return {
        "id": next(_ids),
        "stage": stage,
        "value": value,
        "probability": DEFAULT_PROBABILITY[stage] if probability is None else probability,
        "close_date": close,
        "created_at": datetime.combine(created, datetime.min.time()),
        "furthest_stage": furthest or (stage if stage != "lost" else "new"),
    }


def activity(occurred, kind="note", follow_up=None, done=False, description=""):
    return {
        "id": next(_ids),
        "type": kind,
        "description": description,
        "occurred_at": occurred,
        "follow_up_date": follow_up,
        "done": done,
    }


class TestTheTwelveMonths:
    def test_are_this_month_and_the_11_before_it(self):
        assert twelve_months(TODAY) == [
            "2025-12",
            "2026-01",
            "2026-02",
            "2026-03",
            "2026-04",
            "2026-05",
            "2026-06",
            "2026-07",
            "2026-08",
            "2026-09",
            "2026-10",
            "2026-11",
        ]

    @pytest.mark.parametrize(
        "today, start",
        [
            (date(2026, 11, 30), date(2025, 12, 1)),
            (date(2027, 1, 1), date(2026, 2, 1)),
            (date(2027, 3, 1), date(2026, 4, 1)),
            (date(2027, 3, 31), date(2026, 4, 1)),
            (date(2028, 2, 29), date(2027, 3, 1)),
        ],
    )
    def test_start_on_the_first_day_of_the_earliest_month(self, today, start):
        assert window_start(today) == start
        assert twelve_months(today)[-1] == f"{today.year}-{today.month:02d}"

    def test_a_deal_closed_on_the_first_day_counts_and_the_day_before_doesnt(self):
        result = figures(
            [
                deal("won", 1000, close=date(2025, 12, 1)),
                deal("won", 2000, close=date(2025, 11, 30)),
            ],
            [],
            TODAY,
        )
        assert result["revenue"]["total"] == 1000
        assert result["months"][0] == {
            "month": "2025-12",
            "won_value": 1000,
            "won_count": 1,
            "lost_count": 0,
            "lost_value": 0,
            "running_total": 1000,
        }

    def test_today_counts(self):
        result = figures([deal("lost", 500, close=TODAY)], [], TODAY)
        assert result["revenue"]["deals_lost"] == 1
        assert result["months"][-1]["lost_count"] == 1

    @pytest.mark.parametrize("today", [date(2027, 1, 1), date(2027, 3, 31), date(2028, 2, 29)])
    def test_hold_on_month_edges(self, today):
        start = window_start(today)
        deals = [
            deal("won", 100, close=start),
            deal("won", 200, close=start - timedelta(days=1)),
            deal("won", 400, close=today),
        ]
        result = figures(deals, [], today)
        assert result["revenue"]["total"] == 500
        assert result["months"][0]["won_value"] == 100
        assert result["months"][-1]["won_value"] == 400
        assert result["revenue"]["this_month"] == 400


def test_monthly_won_value_counts_and_running_total():
    deals = [
        deal("won", 10000, close=date(2026, 1, 15)),
        deal("won", 5000, close=date(2026, 1, 20)),
        deal("lost", 7000, close=date(2026, 1, 5)),
        deal("won", 3000, close=date(2026, 3, 2)),
        deal("lost", 1000, close=date(2026, 11, 29)),
    ]
    months = {m["month"]: m for m in figures(deals, [], TODAY)["months"]}
    assert (
        months["2026-01"]["won_value"],
        months["2026-01"]["won_count"],
        months["2026-01"]["lost_count"],
    ) == (
        15000,
        2,
        1,
    )
    assert months["2026-01"]["lost_value"] == 7000
    assert [
        months[k]["running_total"] for k in ("2025-12", "2026-01", "2026-02", "2026-03", "2026-11")
    ] == [
        0,
        15000,
        15000,
        18000,
        18000,
    ]


class TestRevenue:
    def test_total_won_lost_and_win_rate(self):
        deals = [deal("won", 1000, close=date(2026, 5, 1))] * 4 + [
            deal("lost", 1000, close=date(2026, 5, 1))
        ] * 3
        revenue = figures(deals, [], TODAY)["revenue"]
        assert revenue["total"] == 4000
        assert (revenue["deals_won"], revenue["deals_lost"]) == (4, 3)
        assert revenue["win_rate"] == pytest.approx(4 / 7)

    def test_win_rate_is_null_with_no_closed_deals(self):
        revenue = figures([deal("proposal", 1000)], [], TODAY)["revenue"]
        assert revenue["win_rate"] is None
        assert revenue["total"] == 0

    def test_this_month_last_month_and_the_change(self):
        deals = [
            deal("won", 96000, close=date(2026, 11, 3)),
            deal("won", 88000, close=date(2026, 10, 28)),
        ]
        revenue = figures(deals, [], TODAY)["revenue"]
        assert (revenue["this_month"], revenue["last_month"]) == (96000, 88000)
        assert revenue["change_pct"] == pytest.approx(100 * 8000 / 88000)

    def test_the_change_is_null_when_last_month_is_0(self):
        revenue = figures([deal("won", 5000, close=date(2026, 11, 3))], [], TODAY)["revenue"]
        assert revenue["last_month"] == 0
        assert revenue["change_pct"] is None

    def test_the_monthly_average_is_over_12_months(self):
        revenue = figures([deal("won", 664000, close=date(2026, 6, 1))], [], TODAY)["revenue"]
        assert revenue["monthly_average"] == pytest.approx(664000 / 12)


def test_the_pipeline_by_open_stage_with_expected_revenue():
    deals = [
        deal("new", 6500),  # $650
        deal("qualified", 333),  # $83.25
        deal("qualified", 333),  # $83.25
        deal("proposal", 1000, probability=33),  # $330
        deal("won", 99999, close=date(2026, 11, 1)),
        deal("lost", 99999, close=date(2026, 11, 1)),
    ]
    pipeline = figures(deals, [], TODAY)["pipeline"]
    assert pipeline["count"] == 4
    assert pipeline["value"] == 6500 + 666 + 1000
    # $650 + $166.50 + $330 = $1,146.50, rounded once to $1,147
    assert pipeline["expected"] == 1147
    by_stage = {s["stage"]: s for s in pipeline["stages"]}
    assert list(by_stage) == ["new", "qualified", "proposal", "negotiation"]
    assert by_stage["qualified"] == {
        "stage": "qualified",
        "count": 2,
        "value": 666,
        "expected": 167,
        "probability": 25,
    }
    assert by_stage["negotiation"]["count"] == 0
    assert by_stage["negotiation"]["expected"] == 0


class TestTheFunnel:
    def test_counts_deals_by_their_furthest_stage(self):
        deals = [
            deal("lost", 10000, close=date(2026, 9, 1), furthest="proposal"),
            deal("won", 20000, close=date(2026, 9, 1), furthest="won"),
            deal("new", 5000),
            deal("lost", 1000, close=date(2026, 9, 1), furthest="new"),
        ]
        funnel = {f["stage"]: f for f in figures(deals, [], TODAY)["funnel"]}
        assert [s for s in funnel] == ["new", "qualified", "proposal", "negotiation", "won"]
        assert (funnel["new"]["count"], funnel["new"]["value"]) == (4, 36000)
        assert (funnel["qualified"]["count"], funnel["qualified"]["value"]) == (2, 30000)
        assert (funnel["proposal"]["count"], funnel["proposal"]["value"]) == (2, 30000)
        assert (funnel["negotiation"]["count"], funnel["negotiation"]["value"]) == (1, 20000)
        assert (funnel["won"]["count"], funnel["won"]["value"]) == (1, 20000)

    def test_a_deal_created_13_months_ago_doesnt_count(self):
        deals = [
            deal("won", 1000, close=date(2026, 2, 1), created=date(2025, 10, 30)),
            deal("won", 2000, close=date(2026, 2, 1), created=date(2025, 12, 1)),
        ]
        funnel = figures(deals, [], TODAY)["funnel"]
        assert funnel[0]["count"] == 1
        assert funnel[0]["value"] == 2000

    def test_the_share_carried_on(self):
        deals = [
            deal("won", 600, close=date(2026, 9, 1), furthest="won"),
            deal("lost", 400, close=date(2026, 9, 1), furthest="qualified"),
        ]
        funnel = figures(deals, [], TODAY)["funnel"]
        assert [f["carried_on_pct"] for f in funnel] == [
            pytest.approx(100),
            pytest.approx(60),
            pytest.approx(100),
            pytest.approx(100),
            None,
        ]

    def test_a_stage_with_no_value_carries_nothing_on(self):
        funnel = figures([deal("new", 0)], [], TODAY)["funnel"]
        assert all(f["carried_on_pct"] is None for f in funnel)


def test_follow_ups_grouped_soonest_first_without_done_ones():
    noon = datetime(2026, 11, 20, 12)
    acts = [
        activity(noon, follow_up=date(2026, 12, 3), description="Later"),
        activity(noon, follow_up=date(2026, 11, 24), description="Oldest overdue"),
        activity(noon, follow_up=date(2026, 11, 29), description="Yesterday"),
        activity(noon, follow_up=TODAY, description="Today"),
        activity(noon, follow_up=date(2026, 12, 1), description="Tomorrow"),
        activity(noon, follow_up=date(2026, 11, 25), done=True, description="Done"),
        activity(noon, description="No follow-up"),
    ]
    groups = figures([], acts, TODAY)["follow_ups"]
    describe = lambda group: [a["description"] for a in groups[group]]
    assert describe("overdue") == ["Oldest overdue", "Yesterday"]
    assert describe("today") == ["Today"]
    assert describe("upcoming") == ["Tomorrow", "Later"]


def test_the_10_most_recent_activities_include_stage_changes():
    acts = [activity(datetime(2026, 11, day, 9), description=f"Day {day}") for day in range(1, 13)]
    acts.append(activity(datetime(2026, 11, 30, 9, 12), kind="stage_change", description="Moved"))
    recent = figures([], acts, TODAY)["recent"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Moved"
    assert recent[1]["description"] == "Day 12"
    assert recent[-1]["description"] == "Day 4"


# ---------- On the sample data ----------


def expected_figures(deals, activities, today):
    """The dashboard's figures, worked out here from the lists the tables use."""
    start = window_start(today)
    closed = [
        d
        for d in deals
        if d["stage"] in ("won", "lost") and start <= date.fromisoformat(d["close_date"]) <= today
    ]
    won = [d for d in closed if d["stage"] == "won"]
    this_month = sum(d["value"] for d in won if d["close_date"][:7] == today.isoformat()[:7])
    open_deals = [d for d in deals if d["stage"] in ("new", "qualified", "proposal", "negotiation")]
    created = [d for d in deals if start <= date.fromisoformat(d["created_at"][:10]) <= today]
    waiting = [a for a in activities if a["follow_up_date"] and not a["done"]]
    return {
        "total": sum(d["value"] for d in won),
        "deals_won": len(won),
        "deals_lost": len(closed) - len(won),
        "this_month": this_month,
        "open_value": sum(d["value"] for d in open_deals),
        "open_expected": round(sum(d["value"] * d["probability"] for d in open_deals) / 100),
        "funnel": [
            sum(d["value"] for d in created if STAGE_RANK[d["furthest_stage"]] >= STAGE_RANK[stage])
            for stage in ("new", "qualified", "proposal", "negotiation", "won")
        ],
        "overdue": sum(1 for a in waiting if date.fromisoformat(a["follow_up_date"]) < today),
        "upcoming": sum(1 for a in waiting if date.fromisoformat(a["follow_up_date"]) > today),
    }


def actual_figures(dashboard):
    return {
        "total": dashboard["revenue"]["total"],
        "deals_won": dashboard["revenue"]["deals_won"],
        "deals_lost": dashboard["revenue"]["deals_lost"],
        "this_month": dashboard["revenue"]["this_month"],
        "open_value": dashboard["pipeline"]["value"],
        "open_expected": dashboard["pipeline"]["expected"],
        "funnel": [f["value"] for f in dashboard["funnel"]],
        "overdue": len(dashboard["follow_ups"]["overdue"]),
        "upcoming": len(dashboard["follow_ups"]["upcoming"]),
    }


def current(client):
    dashboard = client.get("/api/dashboard").json()
    today = date.fromisoformat(dashboard["today"])
    deals = client.get("/api/deals").json()
    activities = client.get("/api/activities").json()
    return dashboard, expected_figures(deals, activities, today)


def test_the_dashboard_agrees_with_the_deals_and_activities(fixed_today, seeded_client):
    dashboard, expected = current(seeded_client)
    assert actual_figures(dashboard) == expected
    # And with the mockup, figure for figure.
    assert expected["total"] == 664000
    assert expected["open_value"] == 632000
    assert expected["open_expected"] == 314650
    assert round(100 * dashboard["revenue"]["win_rate"]) == 57
    assert len(dashboard["recent"]) == 10


def test_it_changes_after_a_deal_is_moved_to_won(fixed_today, seeded_client):
    before, _ = current(seeded_client)
    deals = seeded_client.get("/api/deals").json()
    proposal = next(d for d in deals if d["name"] == "Annual contract")
    seeded_client.post(f"/api/deals/{proposal['id']}/move", json={"stage": "won", "after_id": None})

    after, expected = current(seeded_client)
    assert actual_figures(after) == expected
    assert after["revenue"]["total"] == before["revenue"]["total"] + 64000
    assert after["revenue"]["this_month"] == before["revenue"]["this_month"] + 64000
    assert after["revenue"]["deals_won"] == before["revenue"]["deals_won"] + 1
    assert after["pipeline"]["value"] == before["pipeline"]["value"] - 64000
    assert after["recent"][0]["description"] == "Moved from Proposal to Won"


def test_it_changes_after_a_follow_up_is_added(fixed_today, seeded_client):
    before, _ = current(seeded_client)
    contact = seeded_client.get("/api/contacts").json()[0]
    for follow_up in ("2026-11-27", "2026-12-05"):
        seeded_client.post(
            "/api/activities",
            json={
                "type": "call",
                "description": "Chase",
                "occurred_at": "2026-11-25T10:00",
                "follow_up_date": follow_up,
                "contact_id": contact["id"],
            },
        )
    after, expected = current(seeded_client)
    assert actual_figures(after) == expected
    assert len(after["follow_ups"]["overdue"]) == len(before["follow_ups"]["overdue"]) + 1
    assert len(after["follow_ups"]["upcoming"]) == len(before["follow_ups"]["upcoming"]) + 1


def test_follow_ups_and_recent_activity_carry_who_added_each_one(fixed_today, seeded_client):
    """Spec D6 and D7: the sample data's teammates, and the stand-in for a new one."""
    teammates = {"Alex Morgan", "Jordan Blake", "Maya Collins", "Theo Ward"}
    dashboard = seeded_client.get("/api/dashboard").json()
    follow_ups = [a for group in dashboard["follow_ups"].values() for a in group]
    assert {a["created_by_name"] for a in follow_ups} <= teammates
    assert {a["created_by_name"] for a in dashboard["recent"]} <= teammates

    contact = seeded_client.get("/api/contacts").json()[0]
    seeded_client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Chase",
            "occurred_at": "2026-11-30T11:59",
            "follow_up_date": "2026-12-01",
            "contact_id": contact["id"],
        },
    )
    dashboard = seeded_client.get("/api/dashboard").json()
    assert dashboard["recent"][0]["created_by_name"] == "Alex Morgan"
