import { describe, expect, it } from "vitest";
import { formatMoney } from "../../lib/money";
import { OPEN_STAGES, type Stage } from "../../lib/stages";
import {
  boardTotals,
  cardAbove,
  columnTotals,
  groupByStage,
  moveDeal,
  place,
  undoMove,
  type BoardDeal,
  type PendingMove,
} from "./pipeline";

const TODAY = "2026-11-30";

function deal(
  id: number,
  stage: Stage,
  position: number,
  extra: Partial<BoardDeal> = {},
): BoardDeal {
  const probability = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }[
    stage
  ];
  return {
    id,
    stage,
    position,
    value: 10000,
    probability,
    close_date: "2026-12-20",
    furthest_stage: stage === "lost" ? "new" : stage,
    ...extra,
  };
}

/** Proposal: 1, 2, 3. Negotiation: 4, 5. */
const BOARD = [
  deal(1, "proposal", 0),
  deal(2, "proposal", 1),
  deal(3, "proposal", 2),
  deal(4, "negotiation", 0),
  deal(5, "negotiation", 1),
];

const order = (deals: BoardDeal[], stage: Stage) => groupByStage(deals)[stage].map((d) => d.id);
const positions = (deals: BoardDeal[], stage: Stage) =>
  groupByStage(deals)[stage].map((d) => d.position);

describe("place, with the backend's cases", () => {
  it("moves upwards and downwards in the same column", () => {
    expect(place([1, 2, 3, 4], 4, 1)).toEqual([1, 4, 2, 3]);
    expect(place([1, 2, 3, 4], 1, 2)).toEqual([2, 3, 1, 4]);
    expect(place([1, 2, 3, 4], 2, 3)).toEqual([1, 3, 4, 2]);
  });

  it("puts a deal into another column at its top, middle and bottom", () => {
    expect(place([5, 6, 7], 1, 0)).toEqual([1, 5, 6, 7]);
    expect(place([5, 6, 7], 1, 2)).toEqual([5, 6, 1, 7]);
    expect(place([5, 6, 7], 1, 3)).toEqual([5, 6, 7, 1]);
  });

  it("puts a deal into an empty column", () => {
    expect(place([], 1, 0)).toEqual([1]);
    expect(place([], 1, 5)).toEqual([1]);
  });

  it("clamps an index past the end, or below 0", () => {
    expect(place([5, 6], 1, 99)).toEqual([5, 6, 1]);
    expect(place([1, 5, 6], 1, 99)).toEqual([5, 6, 1]);
    expect(place([5, 6], 1, -3)).toEqual([1, 5, 6]);
  });
});

describe("moveDeal", () => {
  it("renumbers both columns from 0", () => {
    const after = moveDeal(BOARD, 2, "negotiation", 1, TODAY);
    expect(order(after, "proposal")).toEqual([1, 3]);
    expect(positions(after, "proposal")).toEqual([0, 1]);
    expect(order(after, "negotiation")).toEqual([4, 2, 5]);
    expect(positions(after, "negotiation")).toEqual([0, 1, 2]);
  });

  it("reorders within a column", () => {
    const after = moveDeal(BOARD, 3, "proposal", 0, TODAY);
    expect(order(after, "proposal")).toEqual([3, 1, 2]);
    expect(positions(after, "proposal")).toEqual([0, 1, 2]);
    expect(after.find((d) => d.id === 3)!.probability).toBe(50);
  });

  it("sets the new stage's probability, as the server does", () => {
    const after = moveDeal(
      [...BOARD.slice(0, 4), deal(5, "negotiation", 1, { probability: 60 })],
      1,
      "negotiation",
      0,
      TODAY,
    );
    expect(after.find((d) => d.id === 1)!.probability).toBe(75);
  });

  it("keeps a typed probability when the deal stays in its column", () => {
    const board = [deal(1, "proposal", 0, { probability: 65 }), deal(2, "proposal", 1)];
    expect(moveDeal(board, 1, "proposal", 1, TODAY).find((d) => d.id === 1)!.probability).toBe(65);
  });

  it("sets today's close date for Won and Lost, and keeps it when moved back", () => {
    const won = moveDeal(BOARD, 4, "won", 0, TODAY);
    const moved = won.find((d) => d.id === 4)!;
    expect(moved).toMatchObject({
      stage: "won",
      probability: 100,
      close_date: TODAY,
      furthest_stage: "won",
    });

    const back = moveDeal(won, 4, "negotiation", 0, "2026-12-05");
    expect(back.find((d) => d.id === 4)).toMatchObject({
      stage: "negotiation",
      probability: 75,
      close_date: TODAY,
      furthest_stage: "won",
    });

    const lost = moveDeal(BOARD, 1, "lost", 0, TODAY).find((d) => d.id === 1)!;
    expect(lost).toMatchObject({
      stage: "lost",
      probability: 0,
      close_date: TODAY,
      furthest_stage: "proposal",
    });
  });

  it("leaves the close date of a deal moved between open stages", () => {
    expect(moveDeal(BOARD, 1, "new", 0, TODAY).find((d) => d.id === 1)!.close_date).toBe(
      "2026-12-20",
    );
  });

  it("doesn't change the deals it was given", () => {
    const copy = structuredClone(BOARD);
    moveDeal(BOARD, 2, "won", 0, TODAY);
    expect(BOARD).toEqual(copy);
  });
});

describe("cardAbove, which a move sends as after_id (spec A4)", () => {
  it("is the card above the dropped one, in its column as it looks after the move", () => {
    expect(cardAbove(moveDeal(BOARD, 1, "negotiation", 1, TODAY), 1)).toBe(4);
    expect(cardAbove(moveDeal(BOARD, 1, "negotiation", 2, TODAY), 1)).toBe(5);
    expect(cardAbove(moveDeal(BOARD, 3, "proposal", 1, TODAY), 3)).toBe(1);
  });

  it("is null at the top of a column, and in an empty one", () => {
    expect(cardAbove(moveDeal(BOARD, 2, "negotiation", 0, TODAY), 2)).toBeNull();
    expect(cardAbove(moveDeal(BOARD, 2, "won", 0, TODAY), 2)).toBeNull();
  });

  it("is null for a deal that isn't on the board", () => {
    expect(cardAbove(BOARD, 99)).toBeNull();
  });
});

describe("undoMove", () => {
  // Two quick moves: deal 1 to Negotiation's top, then deal 3 to Proposal's top.
  const first: PendingMove<BoardDeal> = {
    seq: 1,
    id: 1,
    stage: "negotiation",
    index: 0,
    afterId: null,
    previous: BOARD,
  };
  const afterFirst = moveDeal(BOARD, 1, "negotiation", 0, TODAY);
  const second: PendingMove<BoardDeal> = {
    seq: 2,
    id: 3,
    stage: "proposal",
    index: 0,
    afterId: null,
    previous: afterFirst,
  };

  it("undoes the failed move and keeps the move made after it", () => {
    const { deals } = undoMove([first, second], 1, TODAY);
    expect(order(deals!, "negotiation")).toEqual([4, 5]);
    expect(order(deals!, "proposal")).toEqual([3, 1, 2]);
  });

  it("gives the later move a new 'before' board, so undoing it too doesn't bring back the first", () => {
    const { pending } = undoMove([first, second], 1, TODAY);
    expect(pending.map((m) => m.seq)).toEqual([2]);
    const { deals } = undoMove(pending, 2, TODAY);
    expect(deals).toEqual(BOARD);
  });

  it("undoing the last move gives the board from before it", () => {
    const { deals, pending } = undoMove([first, second], 2, TODAY);
    expect(deals).toEqual(afterFirst);
    expect(pending.map((m) => m.seq)).toEqual([1]);
  });

  it("does nothing for a move it doesn't know", () => {
    expect(undoMove([first], 9, TODAY)).toEqual({ deals: undefined, pending: [first] });
  });
});

describe("totals", () => {
  const board = [
    deal(1, "new", 0, { value: 6500 }),
    deal(2, "qualified", 0, { value: 333 }),
    deal(3, "qualified", 1, { value: 333 }),
    deal(4, "proposal", 0, { value: 64000, close_date: "2026-11-18" }),
    deal(5, "negotiation", 0, { value: 55000, close_date: "2026-11-25" }),
    deal(6, "won", 0, { value: 34000, close_date: "2026-11-01" }),
    deal(7, "lost", 0, { value: 8000, close_date: "2026-11-01" }),
  ];

  it("gives a column's count, value and exact expected revenue", () => {
    expect(columnTotals(groupByStage(board).qualified)).toEqual({
      count: 2,
      value: 666,
      expected: 166.5,
    });
  });

  it("leaves Won and Lost out of the board's totals", () => {
    const totals = boardTotals(board, TODAY);
    expect(totals.count).toBe(5);
    expect(totals.value).toBe(6500 + 666 + 64000 + 55000);
  });

  it("adds up: the columns' expected revenue makes the board's, rounded once", () => {
    const columns = groupByStage(board);
    const sum = OPEN_STAGES.reduce(
      (total, stage) => total + columnTotals(columns[stage]).expected,
      0,
    );
    expect(sum).toBeCloseTo(boardTotals(board, TODAY).expected, 10);
    expect(formatMoney(boardTotals(board, TODAY).expected)).toBe("$74,067");
  });

  it("counts the late deals and their value", () => {
    const totals = boardTotals(board, TODAY);
    expect(totals.lateCount).toBe(2);
    expect(totals.lateValue).toBe(64000 + 55000);
  });

  it("changes as soon as a deal moves", () => {
    const after = moveDeal(board, 4, "won", 0, TODAY);
    const totals = boardTotals(after, TODAY);
    expect(totals.count).toBe(4);
    expect(totals.lateCount).toBe(1);
  });
});
