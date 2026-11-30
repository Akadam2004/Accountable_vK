import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { isClosed, STAGE_COLOURS, STAGE_NAMES, type Stage } from "../../lib/stages";
import { IconButton } from "../../ui/Button";
import { Money } from "../../ui/Money";
import { Tooltip } from "../../ui/Tooltip";
import type { Deal } from "../deals/api";
import { ClosedList } from "./ClosedList";
import type { Totals } from "./pipeline";
import { SortableDeal } from "./SortableDeal";

export const columnId = (stage: Stage) => `column:${stage}`;

type Props = {
  stage: Stage;
  /** The deals shown, in order, including one being dragged over this column. */
  deals: Deal[];
  totals: Totals;
  openValue: number;
  expanded: boolean;
  onExpand: () => void;
  onAdd: () => void;
  onOpen: (id: number) => void;
};

/** A stage's column: its header with the figures, and its cards (spec P3). */
export function Column({
  stage,
  deals,
  totals,
  openValue,
  expanded,
  onExpand,
  onAdd,
  onOpen,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage) });
  const colours = STAGE_COLOURS[stage];
  const closed = isClosed(stage);
  const share = openValue > 0 ? (100 * totals.value) / openValue : 0;
  const headingId = `column-${stage}`;

  return (
    <section
      className={`column column--${stage}${isOver ? " column--over" : ""}`}
      aria-labelledby={headingId}
    >
      <div className="column__head">
        <div className="column__title">
          <h2
            id={headingId}
            className="stage-pill"
            style={{ background: colours.pill, color: colours.pillText }}
          >
            {STAGE_NAMES[stage]}
          </h2>
          <span className="column__count num">
            {totals.count}
            <span className="visually-hidden"> {totals.count === 1 ? "deal" : "deals"}</span>
          </span>
          <IconButton
            label={`Add deal in ${STAGE_NAMES[stage]}`}
            className="column__add"
            onClick={onAdd}
          >
            <Plus size={16} aria-hidden="true" />
          </IconButton>
        </div>
        <div className="column__value">
          <Money amount={totals.value} />
        </div>
        {closed ? (
          <p className="column__sub">{stage === "won" ? "Won" : "Lost"}, all time</p>
        ) : (
          <>
            <p className="column__sub">
              <Money amount={totals.expected} className="column__expected" /> expected
            </p>
            <Tooltip content={`${Math.round(share)}% of the open pipeline`}>
              <span
                className="column__share"
                role="img"
                aria-label={`${Math.round(share)}% of the open pipeline`}
              >
                <i style={{ width: `${share}%`, background: colours.fill }} />
              </span>
            </Tooltip>
          </>
        )}
      </div>
      <SortableContext
        id={stage}
        items={deals.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        <div ref={setNodeRef} className="column__cards" data-testid={`column-${stage}`}>
          {closed ? (
            <ClosedList
              deals={deals}
              total={totals.count}
              expanded={expanded}
              onExpand={onExpand}
              onOpen={onOpen}
            />
          ) : (
            deals.map((deal) => (
              <SortableDeal key={deal.id} deal={deal} closed={false} onOpen={onOpen} />
            ))
          )}
        </div>
      </SortableContext>
    </section>
  );
}
