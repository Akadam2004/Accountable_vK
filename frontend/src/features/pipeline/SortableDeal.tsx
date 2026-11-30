import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { KeyboardEvent } from "react";
import type { Deal } from "../deals/api";
import { ClosedRow, DealCard } from "./DealCard";

type Props = {
  deal: Deal;
  /** Won and Lost show compact rows. */
  closed: boolean;
  onOpen: (id: number) => void;
};

/** A card or row that can be dragged, moved with the keyboard, or clicked to open. */
export function SortableDeal({ deal, closed, onOpen }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  });
  const Component = closed ? ClosedRow : DealCard;
  return (
    <Component
      ref={setNodeRef}
      deal={deal}
      placeholder={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(deal.id)}
      onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
        listeners?.onKeyDown?.(event);
        if (event.key === "Enter" && !isDragging && !event.defaultPrevented) onOpen(deal.id);
      }}
    />
  );
}
