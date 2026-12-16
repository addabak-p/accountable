"""Board moves: place and stage in one request (spec 2.3, R34)."""

import pytest


@pytest.fixture
def column(api):
    """Four deals in Proposal, top to bottom: A, B, C, D."""
    org = api.org()
    names = ["D", "C", "B", "A"]  # each new deal goes to the top
    deals = {n: api.deal(n, organization_id=org["id"], stage="proposal") for n in names}
    return deals


def order(api, stage):
    rows = [d for d in api.get("/api/deals") if d["stage"] == stage]
    return [d["name"] for d in sorted(rows, key=lambda d: d["position"])]


def history_len(api, deal_id):
    return len(api.get(f"/api/deals/{deal_id}/history"))


def test_column_starts_in_order(api, column):
    assert order(api, "proposal") == ["A", "B", "C", "D"]


def test_move_within_a_column_to_the_middle(api, column):
    response = api.move(column["A"]["id"], stage="proposal", before_id=column["C"]["id"], after_id=column["D"]["id"])
    assert response.status_code == 200
    assert order(api, "proposal") == ["B", "C", "A", "D"]
    assert history_len(api, column["A"]["id"]) == 1  # no stage change, no history


def test_move_within_a_column_to_top_and_bottom(api, column):
    api.move(column["C"]["id"], stage="proposal", after_id=column["A"]["id"])
    assert order(api, "proposal") == ["C", "A", "B", "D"]
    api.move(column["A"]["id"], stage="proposal", before_id=column["D"]["id"])
    assert order(api, "proposal") == ["C", "B", "D", "A"]


def test_one_neighbour_is_enough(api, column):
    # Only the card above: lands between it and its current neighbour below.
    api.move(column["D"]["id"], stage="proposal", before_id=column["A"]["id"])
    assert order(api, "proposal") == ["A", "D", "B", "C"]
    # Only the card below.
    api.move(column["A"]["id"], stage="proposal", after_id=column["C"]["id"])
    assert order(api, "proposal") == ["D", "B", "A", "C"]


def test_move_to_another_column_changes_stage_and_place(api, column):
    org = api.org("Other")
    x = api.deal("X", organization_id=org["id"], stage="negotiation")
    y = api.deal("Y", organization_id=org["id"], stage="negotiation")  # Y above X
    moved = api.move(column["B"]["id"], stage="negotiation", before_id=y["id"], after_id=x["id"]).json()
    assert moved["stage"] == "negotiation" and moved["probability"] == 40
    assert order(api, "negotiation") == ["Y", "B", "X"]
    assert order(api, "proposal") == ["A", "C", "D"]
    assert history_len(api, column["B"]["id"]) == 2


def test_move_into_an_empty_column(api, column):
    moved = api.move(column["A"]["id"], stage="qualified").json()
    assert moved["stage"] == "qualified" and moved["position"] == 1.0


def test_no_neighbours_means_the_top(api, column):
    api.move(column["D"]["id"], stage="proposal")
    assert order(api, "proposal")[0] == "D"


def test_many_drops_into_the_same_gap_renumber_the_column(api, column):
    # Keep dropping a card between A and the card just below A. The gap halves
    # each time until the column is renumbered; the order must stay right.
    org = api.org("More")
    extra = [api.deal(f"E{i}", organization_id=org["id"], stage="negotiation") for i in range(60)]
    for card in extra:
        top = order(api, "proposal")
        below = next(d for d in api.get("/api/deals") if d["name"] == top[1])
        response = api.move(card["id"], stage="proposal", before_id=column["A"]["id"], after_id=below["id"])
        assert response.status_code == 200, response.text
    final = order(api, "proposal")
    assert final[0] == "A"
    assert final[1:61] == [f"E{i}" for i in range(59, -1, -1)]
    assert final[61:] == ["B", "C", "D"]
    positions = [d["position"] for d in api.get("/api/deals") if d["stage"] == "proposal"]
    assert len(set(positions)) == len(positions)


def test_neighbours_must_be_in_the_target_column(api, column):
    org = api.org("Other")
    elsewhere = api.deal("Z", organization_id=org["id"], stage="won")
    response = api.move(column["A"]["id"], stage="proposal", before_id=elsewhere["id"])
    assert response.status_code == 422
    assert response.json()["fields"] == {"before_id": "That card is not in this column"}
    response = api.move(column["A"]["id"], stage="proposal", after_id=column["A"]["id"])
    assert response.status_code == 422


def test_neighbours_must_be_next_to_each_other(api, column):
    response = api.move(column["D"]["id"], stage="proposal", before_id=column["A"]["id"], after_id=column["C"]["id"])
    assert response.status_code == 422
    assert order(api, "proposal") == ["A", "B", "C", "D"]


def test_deleted_cards_are_not_neighbours(api, column):
    api.delete(f"/api/deals/{column['B']['id']}")
    response = api.move(column["D"]["id"], stage="proposal", before_id=column["B"]["id"])
    assert response.status_code == 422
    api.move(column["D"]["id"], stage="proposal", before_id=column["A"]["id"], after_id=column["C"]["id"])
    assert order(api, "proposal") == ["A", "D", "C"]


def test_moving_a_deleted_deal_is_404(api, column):
    api.delete(f"/api/deals/{column['A']['id']}")
    assert api.move(column["A"]["id"], stage="won").status_code == 404


def test_failed_move_changes_nothing(api, column):
    before = api.get("/api/deals")
    assert api.move(column["A"]["id"], stage="negotiation", before_id=9999).status_code == 422
    assert api.get("/api/deals") == before
    assert history_len(api, column["A"]["id"]) == 1
