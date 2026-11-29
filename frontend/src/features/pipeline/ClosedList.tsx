import type { Deal } from "../deals/api";
import { SortableDeal } from "./SortableDeal";

export const VISIBLE_ROWS = 10;

type Props = {
  deals: Deal[];
  total: number;
  expanded: boolean;
  onExpand: () => void;
  onOpen: (id: number) => void;
};

/** Won and Lost as compact rows: the first 10, then "Show all 24" (spec P5). */
export function ClosedList({ deals, total, expanded, onExpand, onOpen }: Props) {
  return (
    <div className="closed-list">
      {deals.map((deal) => (
        <SortableDeal key={deal.id} deal={deal} closed onOpen={onOpen} />
      ))}
      {!expanded && total > VISIBLE_ROWS && (
        <button type="button" className="closed-list__more link" onClick={onExpand}>
          Show all {total}
        </button>
      )}
    </div>
  );
}
