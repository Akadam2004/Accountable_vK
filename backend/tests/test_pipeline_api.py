import pytest


def column(client, stage):
    return [d["name"] for d in client.get("/api/deals").json() if d["stage"] == stage]


def positions(client, stage):
    return [d["position"] for d in client.get("/api/deals").json() if d["stage"] == stage]


@pytest.fixture
def board(make_deal):
    """Proposal: P0, P1, P2. Negotiation: N0, N1."""
    deals = {}
    for name in ("P0", "P1", "P2"):
        deals[name] = make_deal(name=name, stage="proposal", value=10000, close_date="2026-12-20")
    for name in ("N0", "N1"):
        deals[name] = make_deal(name=name, stage="negotiation", value=20000)
    return deals


def move(client, deal, stage, index):
    return client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": index})


class TestMovingToAnotherColumn:
    def test_changes_stage_probability_and_close_date(self, client, board, fixed_today):
        moved = move(client, board["P1"], "won", 0).json()
        assert moved["stage"] == "won"
        assert moved["probability"] == 100
        assert moved["close_date"] == fixed_today.isoformat()

        moved = move(client, board["P0"], "negotiation", 1).json()
        assert moved["probability"] == 75
        assert moved["close_date"] == "2026-12-20", "an open stage keeps the date"

    def test_adds_an_entry(self, client, board, fixed_today):
        move(client, board["P1"], "negotiation", 1)
        entries = [a for a in client.get(f"/api/activities?deal_id={board['P1']['id']}").json()]
        assert [a["description"] for a in entries] == ["Moved from Proposal to Negotiation"]

    def test_renumbers_both_columns(self, client, board):
        move(client, board["P1"], "negotiation", 1)
        assert column(client, "proposal") == ["P0", "P2"]
        assert positions(client, "proposal") == [0, 1]
        assert column(client, "negotiation") == ["N0", "P1", "N1"]
        assert positions(client, "negotiation") == [0, 1, 2]

    def test_to_the_top_of_a_column(self, client, board):
        move(client, board["P2"], "negotiation", 0)
        assert column(client, "negotiation") == ["P2", "N0", "N1"]

    def test_into_an_empty_column(self, client, board):
        moved = move(client, board["P0"], "new", 0).json()
        assert moved["position"] == 0
        assert column(client, "new") == ["P0"]


def test_a_move_within_a_column_reorders_it_and_adds_no_entry(client, board):
    moved = move(client, board["P2"], "proposal", 0).json()
    assert moved["position"] == 0
    assert column(client, "proposal") == ["P2", "P0", "P1"]
    assert positions(client, "proposal") == [0, 1, 2]
    assert client.get(f"/api/activities?deal_id={board['P2']['id']}").json() == []

    move(client, board["P2"], "proposal", 2)
    assert column(client, "proposal") == ["P0", "P1", "P2"]


def test_an_index_past_the_end_goes_to_the_bottom(client, board):
    move(client, board["P0"], "negotiation", 99)
    assert column(client, "negotiation") == ["N0", "N1", "P0"]
    move(client, board["P1"], "proposal", 99)
    assert column(client, "proposal") == ["P2", "P1"]


def test_into_won_and_back_keeps_the_close_date_and_furthest_stage(client, board, fixed_today):
    move(client, board["N0"], "won", 0)
    back = move(client, board["N0"], "negotiation", 0).json()
    assert back["stage"] == "negotiation"
    assert back["close_date"] == fixed_today.isoformat()
    assert back["furthest_stage"] == "won"
    assert back["probability"] == 75
    entries = client.get(f"/api/activities?deal_id={board['N0']['id']}").json()
    assert [a["description"] for a in entries] == [
        "Moved from Won to Negotiation",
        "Moved from Negotiation to Won",
    ]


def test_an_unknown_stage_gives_422_and_an_unknown_deal_404(client, board):
    response = move(client, board["P0"], "archived", 0)
    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "stage"
    missing = client.post("/api/deals/999/move", json={"stage": "new", "index": 0})
    assert missing.status_code == 404
    assert missing.json() == {"detail": "That deal doesn't exist."}
