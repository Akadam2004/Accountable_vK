from datetime import date

import pytest

from backend.crm import stages
from backend.crm.stages import (
    DEFAULT_PROBABILITY,
    expected_units,
    furthest,
    is_late,
    place,
    stage_change,
    stage_change_text,
)

TODAY = date(2026, 11, 30)


def deal(stage="proposal", furthest_stage=None, probability=None, close_date=date(2026, 12, 15)):
    return {
        "stage": stage,
        "furthest_stage": furthest_stage or (stage if stage != "lost" else "new"),
        "probability": DEFAULT_PROBABILITY[stage] if probability is None else probability,
        "close_date": close_date,
    }


@pytest.mark.parametrize(
    "stage, probability",
    [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ],
)
def test_default_probability_for_each_stage(stage, probability):
    assert DEFAULT_PROBABILITY[stage] == probability


class TestStageChange:
    def test_sets_the_new_stages_probability(self):
        fields, _ = stage_change(deal("proposal", probability=60), "negotiation", TODAY, set())
        assert fields["stage"] == "negotiation"
        assert fields["probability"] == 75

    def test_keeps_a_probability_that_was_sent(self):
        fields, _ = stage_change(deal("proposal"), "negotiation", TODAY, {"probability"})
        assert "probability" not in fields

    @pytest.mark.parametrize("closed", ["won", "lost"])
    def test_won_and_lost_set_the_close_date_to_today(self, closed):
        fields, _ = stage_change(deal("negotiation"), closed, TODAY, set())
        assert fields["close_date"] == TODAY

    @pytest.mark.parametrize("closed", ["won", "lost"])
    def test_won_and_lost_keep_a_close_date_that_was_sent(self, closed):
        fields, _ = stage_change(deal("negotiation"), closed, TODAY, {"close_date"})
        assert "close_date" not in fields

    def test_moving_back_from_won_keeps_the_close_date(self):
        won = deal("won", close_date=date(2026, 11, 2))
        fields, _ = stage_change(won, "negotiation", TODAY, set())
        assert "close_date" not in fields
        assert fields["probability"] == 75

    def test_open_stages_leave_the_close_date_alone(self):
        fields, _ = stage_change(deal("new"), "qualified", TODAY, set())
        assert "close_date" not in fields

    def test_furthest_stage_never_goes_down(self):
        fields, _ = stage_change(deal("won", furthest_stage="won"), "negotiation", TODAY, set())
        assert fields["furthest_stage"] == "won"
        fields, _ = stage_change(
            deal("proposal", furthest_stage="negotiation"), "qualified", TODAY, set()
        )
        assert fields["furthest_stage"] == "negotiation"

    def test_furthest_stage_goes_up(self):
        fields, _ = stage_change(deal("proposal"), "won", TODAY, set())
        assert fields["furthest_stage"] == "won"

    def test_furthest_stage_ignores_lost(self):
        fields, _ = stage_change(deal("proposal"), "lost", TODAY, set())
        assert fields["furthest_stage"] == "proposal"

    def test_the_entry_reads_moved_from_to(self):
        _, entry = stage_change(deal("proposal"), "negotiation", TODAY, set())
        assert entry == ("proposal", "negotiation")
        assert stage_change_text(*entry) == "Moved from Proposal to Negotiation"

    def test_changing_to_the_same_stage_does_nothing(self):
        fields, entry = stage_change(deal("proposal"), "proposal", TODAY, set())
        assert fields == {}
        assert entry is None


def test_furthest_by_rank():
    assert furthest("new", "qualified") == "qualified"
    assert furthest("negotiation", "new") == "negotiation"
    assert furthest("qualified", "lost") == "qualified"
    assert furthest("negotiation", "won") == "won"


def test_initial_furthest_is_new_for_a_deal_created_at_lost():
    assert stages.initial_furthest("lost") == "new"
    assert stages.initial_furthest("proposal") == "proposal"


class TestPlace:
    """`place(column, deal, after_id)`: straight after `after_id`, or at the top for None."""

    def test_same_column_upwards(self):
        assert place([1, 2, 3, 4], 4, 1) == [1, 4, 2, 3]

    def test_same_column_downwards(self):
        assert place([1, 2, 3, 4], 1, 3) == [2, 3, 1, 4]

    def test_same_column_to_the_bottom(self):
        assert place([1, 2, 3, 4], 2, 4) == [1, 3, 4, 2]

    def test_same_column_to_the_top(self):
        assert place([1, 2, 3, 4], 3, None) == [3, 1, 2, 4]

    def test_another_column_at_the_top(self):
        assert place([5, 6, 7], 1, None) == [1, 5, 6, 7]

    def test_another_column_in_the_middle(self):
        assert place([5, 6, 7], 1, 6) == [5, 6, 1, 7]

    def test_another_column_at_the_bottom(self):
        assert place([5, 6, 7], 1, 7) == [5, 6, 7, 1]

    def test_an_empty_column(self):
        assert place([], 1, None) == [1]

    def test_after_a_card_that_has_left_the_column_goes_to_the_bottom(self):
        assert place([5, 6], 1, 99) == [5, 6, 1]
        assert place([], 1, 99) == [1]

    def test_after_itself_goes_to_the_bottom(self):
        """The board never names the dropped card itself, but if it did, that card isn't
        among the others, so it goes to the bottom like any card that has left."""
        assert place([5, 1, 6], 1, 1) == [5, 6, 1]

    @pytest.mark.parametrize("after_id", [None, 10, 11, 13, 14, 99])
    def test_positions_are_always_0_to_n_minus_1(self, after_id):
        column = place([10, 11, 12, 13, 14], 12, after_id)
        # Each deal once, so numbering the list gives positions 0 to n-1 with no gaps.
        assert sorted(column) == [10, 11, 12, 13, 14]
        others = [i for i in column if i != 12]
        assert others == [10, 11, 13, 14]
        if after_id in others:
            assert column.index(12) == column.index(after_id) + 1


class TestIsLate:
    def test_open_and_past_its_date(self):
        assert is_late("proposal", date(2026, 11, 29), TODAY)

    def test_due_today_is_not_late(self):
        assert not is_late("proposal", TODAY, TODAY)

    @pytest.mark.parametrize("closed", ["won", "lost"])
    def test_closed_is_never_late(self, closed):
        assert not is_late(closed, date(2026, 1, 1), TODAY)

    def test_no_date_is_not_late(self):
        assert not is_late("new", None, TODAY)


class TestExpectedRevenue:
    def test_is_exact_in_hundredths_of_a_dollar(self):
        assert expected_units(6500, 10) == 65000  # $650.00
        assert expected_units(333, 25) == 8325  # $83.25, not rounded

    def test_the_columns_add_up_to_the_board_total(self):
        # Values that each round differently, so rounding per deal or per column would drift.
        deals = [
            ("new", 333),
            ("new", 1001),
            ("qualified", 1111),
            ("qualified", 2223),
            ("proposal", 999),
            ("negotiation", 4321),
            ("negotiation", 17),
        ]
        columns: dict[str, int] = {}
        for stage, value in deals:
            columns[stage] = columns.get(stage, 0) + expected_units(
                value, DEFAULT_PROBABILITY[stage]
            )
        board = sum(expected_units(value, DEFAULT_PROBABILITY[stage]) for stage, value in deals)
        assert sum(columns.values()) == board
        # Rounding once, at the end, for display.
        assert round(board / 100) == round(sum(columns.values()) / 100)
