// The board's rules, pure, matching `backend/crm/stages.py`: where a dropped deal lands,
// what a move changes, and the totals the board shows.

import { isLate } from "../../lib/dates";
import { expectedRevenue } from "../../lib/money";
import { DEFAULT_PROBABILITY, isClosed, isOpen, STAGES, type Stage } from "../../lib/stages";

export type BoardDeal = {
  id: number;
  stage: Stage;
  position: number;
  value: number;
  probability: number;
  close_date: string | null;
  furthest_stage: Stage;
};

const RANK: Partial<Record<Stage, number>> = {
  new: 0,
  qualified: 1,
  proposal: 2,
  negotiation: 3,
  won: 4,
};

/** Each stage's deals, in their column order. */
export function groupByStage<T extends BoardDeal>(deals: T[]): Record<Stage, T[]> {
  const columns = Object.fromEntries(STAGES.map((stage) => [stage, [] as T[]])) as Record<
    Stage,
    T[]
  >;
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const stage of STAGES) columns[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return columns;
}

/**
 * A column's new order with `dealId` at `index`: taken out first if it's already there,
 * and the index clamped to the column's length. The same as the backend's `place`.
 */
export function place(columnIds: number[], dealId: number, index: number): number[] {
  const ids = columnIds.filter((id) => id !== dealId);
  const at = Math.max(0, Math.min(index, ids.length));
  ids.splice(at, 0, dealId);
  return ids;
}

/**
 * The card straight above `dealId` in its column, or null when it's at the top. A move names
 * it, rather than a place, so a move made from a board that's out of date still lands just
 * below the card it was dropped under (spec A4, P6).
 */
export function cardAbove(deals: BoardDeal[], dealId: number): number | null {
  const moved = deals.find((d) => d.id === dealId);
  if (!moved) return null;
  const column = groupByStage(deals)[moved.stage];
  const at = column.findIndex((d) => d.id === dealId);
  return at > 0 ? column[at - 1].id : null;
}

/** The furthest stage reached: it never goes down, and Lost doesn't count. */
export function furthest(old: Stage, next: Stage): Stage {
  const nextRank = RANK[next];
  if (nextRank === undefined) return old;
  return nextRank > (RANK[old] ?? 0) ? next : old;
}

/**
 * The board after a drop, as the server will make it: a new stage takes its usual
 * probability, Won and Lost set the close date to today, and both columns are renumbered.
 */
export function moveDeal<T extends BoardDeal>(
  deals: T[],
  dealId: number,
  stage: Stage,
  index: number,
  today: string,
): T[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;
  const columns = groupByStage(deals);
  const target = place(
    columns[stage].map((d) => d.id),
    dealId,
    index,
  );
  const source =
    moving.stage === stage
      ? target
      : columns[moving.stage].map((d) => d.id).filter((id) => id !== dealId);
  const positions = new Map<number, number>();
  target.forEach((id, i) => positions.set(id, i));
  source.forEach((id, i) => positions.set(id, i));

  return deals.map((deal) => {
    if (deal.id === dealId) {
      const changed = stage !== deal.stage;
      return {
        ...deal,
        stage,
        position: positions.get(deal.id)!,
        probability: changed ? DEFAULT_PROBABILITY[stage] : deal.probability,
        close_date: changed && isClosed(stage) ? today : deal.close_date,
        furthest_stage: changed ? furthest(deal.furthest_stage, stage) : deal.furthest_stage,
      };
    }
    const position = positions.get(deal.id);
    return position === undefined || position === deal.position ? deal : { ...deal, position };
  });
}

/** A move shown on the board and not yet saved, with the board as it was just before it. */
export type PendingMove<T> = {
  seq: number;
  id: number;
  stage: Stage;
  /** Its place on this board, to make the move again on top of another. */
  index: number;
  /** The card it was dropped below, which the server places it after. */
  afterId: number | null;
  previous: T[] | undefined;
};

/**
 * The board once a failed move is undone, while later moves are still being saved: the
 * board from before the failed move, with each later move made again on top. The later
 * moves get new "before" boards, so if one of them fails too, undoing it doesn't bring
 * back the move that already failed.
 */
export function undoMove<T extends BoardDeal>(
  pending: PendingMove<T>[],
  failedSeq: number,
  today: string,
): { deals: T[] | undefined; pending: PendingMove<T>[] } {
  const at = pending.findIndex((m) => m.seq === failedSeq);
  if (at < 0) return { deals: undefined, pending };
  let deals = pending[at].previous;
  const later = pending.slice(at + 1).map((move) => {
    const redone = { ...move, previous: deals };
    if (deals) deals = moveDeal(deals, move.id, move.stage, move.index, today);
    return redone;
  });
  return { deals, pending: [...pending.slice(0, at), ...later] };
}

export type Totals = { count: number; value: number; expected: number };

/** A column's count, value and expected revenue (summed exactly). */
export function columnTotals(deals: Pick<BoardDeal, "value" | "probability">[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, d) => sum + d.value, 0),
    expected: expectedRevenue(deals),
  };
}

export type BoardTotals = Totals & { lateCount: number; lateValue: number };

/** The open pipeline's figures, leaving out Won and Lost (spec P2). */
export function boardTotals(deals: BoardDeal[], today: string): BoardTotals {
  const open = deals.filter((d) => isOpen(d.stage));
  const late = open.filter((d) => isLate(d, today));
  return {
    ...columnTotals(open),
    lateCount: late.length,
    lateValue: late.reduce((sum, d) => sum + d.value, 0),
  };
}
