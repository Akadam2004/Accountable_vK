import { CircleAlert } from "lucide-react";
import { todayISO } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { boardTotals, type BoardDeal } from "./pipeline";

/** The open pipeline's value, its expected revenue, and the late deals (spec P2). */
export function BoardSummary({ deals }: { deals: BoardDeal[] }) {
  const totals = boardTotals(deals, todayISO());
  return (
    <dl className="board-summary" aria-label="Open pipeline">
      <div className="board-summary__figure">
        <dt className="label">Open pipeline</dt>
        <dd className="num" data-testid="summary-value">
          {formatMoney(totals.value)}
        </dd>
      </div>
      <div className="board-summary__figure">
        <dt className="label">Expected revenue</dt>
        <dd className="num" data-testid="summary-expected">
          {formatMoney(totals.expected)}
        </dd>
      </div>
      <div className="board-summary__figure board-summary__figure--late">
        <dt className="label">
          <CircleAlert size={13} aria-hidden="true" />
          Late, {totals.lateCount} {totals.lateCount === 1 ? "deal" : "deals"}
        </dt>
        <dd className="num" data-testid="summary-late">
          {formatMoney(totals.lateValue)}
        </dd>
      </div>
    </dl>
  );
}
