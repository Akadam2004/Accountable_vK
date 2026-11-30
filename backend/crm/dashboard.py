"""Every dashboard figure in one response (spec D1 to D8, A7).

`figures()` is pure, so the rules are tested on hand-built data with fixed dates.
Money is whole dollars. Expected revenue is summed exactly, in hundredths of a dollar,
and rounded to the dollar only after summing.
"""

from collections.abc import Iterable, Mapping
from datetime import date, datetime

from fastapi import APIRouter

from backend import clock, db
from backend.crm import activities
from backend.crm import deals as deals_module
from backend.crm.stages import DEFAULT_PROBABILITY, OPEN_STAGES, STAGE_RANK, expected_units

FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")


def _dollars(units: int) -> int:
    """Hundredths of a dollar to whole dollars, rounding half up."""
    return (units + 50) // 100


def _month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def twelve_months(today: date) -> list[str]:
    """This calendar month and the 11 before it, oldest first (spec D8)."""
    keys = []
    year, month = today.year, today.month
    for _ in range(12):
        keys.append(f"{year:04d}-{month:02d}")
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return keys[::-1]


def window_start(today: date) -> date:
    year, month = map(int, twelve_months(today)[0].split("-"))
    return date(year, month, 1)


def _as_date(value: date | datetime) -> date:
    return value.date() if isinstance(value, datetime) else value


def figures(deals: Iterable[Mapping], activities_: Iterable[Mapping], today: date) -> dict:
    deals = list(deals)
    activities_ = list(activities_)
    start = window_start(today)
    keys = twelve_months(today)

    def closed_in_window(deal: Mapping) -> bool:
        return (
            deal["stage"] in ("won", "lost")
            and deal["close_date"] is not None
            and start <= deal["close_date"] <= today
        )

    closed = [d for d in deals if closed_in_window(d)]
    won = [d for d in closed if d["stage"] == "won"]
    lost = [d for d in closed if d["stage"] == "lost"]

    # Month by month, with the running total of revenue won.
    months: list[dict] = []
    running = 0
    for key in keys:
        won_here = [d for d in won if _month_key(d["close_date"]) == key]
        lost_here = [d for d in lost if _month_key(d["close_date"]) == key]
        won_value = sum(d["value"] for d in won_here)
        running += won_value
        months.append(
            {
                "month": key,
                "won_value": won_value,
                "won_count": len(won_here),
                "lost_count": len(lost_here),
                "lost_value": sum(d["value"] for d in lost_here),
                "running_total": running,
            }
        )

    total = sum(d["value"] for d in won)
    this_month = months[-1]["won_value"]
    last_month = months[-2]["won_value"]
    revenue = {
        "total": total,
        "deals_won": len(won),
        "deals_lost": len(lost),
        "win_rate": len(won) / len(closed) if closed else None,
        "this_month": this_month,
        "last_month": last_month,
        "change_pct": 100 * (this_month - last_month) / last_month if last_month else None,
        "monthly_average": total / 12,
    }

    # The open pipeline, by stage.
    open_deals = [d for d in deals if d["stage"] in OPEN_STAGES]
    stage_rows = []
    for stage in OPEN_STAGES:
        here = [d for d in open_deals if d["stage"] == stage]
        stage_rows.append(
            {
                "stage": stage,
                "count": len(here),
                "value": sum(d["value"] for d in here),
                "expected": _dollars(
                    sum(expected_units(d["value"], d["probability"]) for d in here)
                ),
                "probability": DEFAULT_PROBABILITY[stage],
            }
        )
    pipeline = {
        "count": len(open_deals),
        "value": sum(d["value"] for d in open_deals),
        "expected": _dollars(sum(expected_units(d["value"], d["probability"]) for d in open_deals)),
        "stages": stage_rows,
    }

    # The funnel: deals created in the 12 months, by the furthest stage each reached.
    created = [d for d in deals if start <= _as_date(d["created_at"]) <= today]
    funnel: list[dict] = []
    for stage in FUNNEL_STAGES:
        reached = [d for d in created if STAGE_RANK[d["furthest_stage"]] >= STAGE_RANK[stage]]
        funnel.append(
            {"stage": stage, "count": len(reached), "value": sum(d["value"] for d in reached)}
        )
    for here, after in zip(funnel, [*funnel[1:], None]):
        here["carried_on_pct"] = (
            100 * after["value"] / here["value"] if after is not None and here["value"] else None
        )

    # Follow-ups that aren't done, soonest first.
    waiting = sorted(
        (a for a in activities_ if a["follow_up_date"] is not None and not a["done"]),
        key=lambda a: (a["follow_up_date"], a["occurred_at"], a["id"]),
    )
    follow_ups = {
        "overdue": [a for a in waiting if a["follow_up_date"] < today],
        "today": [a for a in waiting if a["follow_up_date"] == today],
        "upcoming": [a for a in waiting if a["follow_up_date"] > today],
    }

    recent = sorted(activities_, key=lambda a: (a["occurred_at"], a["id"]), reverse=True)[:10]

    return {
        "today": today,
        "months": months,
        "revenue": revenue,
        "pipeline": pipeline,
        "funnel": funnel,
        "follow_ups": follow_ups,
        "recent": recent,
    }


router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def dashboard_route(conn: db.Conn) -> dict:
    return figures(deals_module.list_deals(conn), activities.list_activities(conn), clock.today())
