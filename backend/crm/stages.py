"""The stage rules (spec 2.2), pure, with no database."""

from collections.abc import Mapping, Sequence
from datetime import date

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")

STAGE_NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

DEFAULT_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

# How far along a stage is, for `furthest_stage`. Lost is never counted.
STAGE_RANK = {"new": 0, "qualified": 1, "proposal": 2, "negotiation": 3, "won": 4}

# The order columns appear in, for sorting deals by stage.
STAGE_ORDER = {stage: i for i, stage in enumerate(STAGES)}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """Open, with a close date before today."""
    return is_open(stage) and close_date is not None and close_date < today


def expected_units(value: int, probability: int) -> int:
    """Expected revenue in hundredths of a dollar, kept exact so totals add up.

    Divide by 100 only for display.
    """
    return value * probability


def furthest(old: str, new: str) -> str:
    """The furthest stage reached: it never goes down, and Lost doesn't count."""
    if new not in STAGE_RANK:
        return old
    return new if STAGE_RANK[new] > STAGE_RANK[old] else old


def initial_furthest(stage: str) -> str:
    """A new deal has reached its own stage, or New when it's created at Lost (spec 2.2.6)."""
    return stage if stage in STAGE_RANK else "new"


def stage_change_text(from_stage: str, to_stage: str) -> str:
    return f"Moved from {STAGE_NAMES[from_stage]} to {STAGE_NAMES[to_stage]}"


def stage_change(
    deal: Mapping, new_stage: str, today: date, sent_fields: Mapping | set
) -> tuple[dict, tuple[str, str] | None]:
    """The field changes for moving `deal` to `new_stage`, and the stage-change entry.

    - The probability becomes the new stage's, unless the request sent one.
    - Won and Lost set the close date to today, unless the request sent one.
      Moving back to an open stage leaves the date as it is.
    - `furthest_stage` is the furthest reached, with Lost never counted.
    - The entry is `(from_stage, to_stage)`. Changing to the same stage does nothing.
    """
    old_stage = deal["stage"]
    if new_stage == old_stage:
        return {}, None

    fields: dict = {
        "stage": new_stage,
        "furthest_stage": furthest(deal["furthest_stage"], new_stage),
    }
    if "probability" not in sent_fields:
        fields["probability"] = DEFAULT_PROBABILITY[new_stage]
    if new_stage in CLOSED_STAGES and "close_date" not in sent_fields:
        fields["close_date"] = today
    return fields, (old_stage, new_stage)


def place(column_ids: Sequence[int], deal_id: int, after_id: int | None) -> list[int]:
    """A column's new order with `deal_id` straight after `after_id`, or at the top when it's
    None (spec 2.2.5). If `after_id` has left the column, the deal goes to the bottom.

    The deal is taken out first if it's already in the column. Each id's position is its
    place in the list.
    """
    ids = [i for i in column_ids if i != deal_id]
    if after_id is None:
        index = 0
    elif after_id in ids:
        index = ids.index(after_id) + 1
    else:
        index = len(ids)
    ids.insert(index, deal_id)
    return ids
