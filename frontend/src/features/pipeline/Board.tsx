import {
  closestCenter,
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { isClosed, OPEN_STAGES, STAGES, type Stage } from "../../lib/stages";
import type { Deal } from "../deals/api";
import { announce, INSTRUCTIONS, type Where } from "./announcements";
import { useMoveDeal } from "./api";
import { VISIBLE_ROWS } from "./ClosedList";
import { Column } from "./Column";
import { ClosedRow, DealCard } from "./DealCard";
import { columnTotals, groupByStage } from "./pipeline";

type Columns = Record<Stage, number[]>;

const dropAnimation: DropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: "0" } } }),
};

function stageOfColumn(id: UniqueIdentifier): Stage | null {
  return typeof id === "string" && id.startsWith("column:") ? (id.slice("column:".length) as Stage) : null;
}

/**
 * The six columns and drag and drop (spec P1, P6). While a card is dragged, the board
 * keeps its own copy of the columns so a gap opens where the card will land; on the drop
 * it calls the move, which updates the cached deals at once and saves in the background.
 */
export function Board({ deals, onAdd }: { deals: Deal[]; onAdd: (stage: Stage) => void }) {
  const navigate = useNavigate();
  const move = useMoveDeal();
  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const grouped = useMemo(() => groupByStage(deals), [deals]);
  const base = useMemo(
    () => Object.fromEntries(STAGES.map((s) => [s, grouped[s].map((d) => d.id)])) as Columns,
    [grouped],
  );

  const [dragColumns, setDragColumns] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Record<Stage, boolean>>({
    new: true, qualified: true, proposal: true, negotiation: true, won: false, lost: false,
  });
  const columns = dragColumns ?? base;
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const justDropped = useRef(false);
  // After a drop, the board keeps its own arrangement until the cached deals catch up,
  // which TanStack Query tells React about a moment later. Without this the card would
  // flash back to where it started.
  const waitingForCache = useRef(false);
  useEffect(() => {
    if (waitingForCache.current) {
      waitingForCache.current = false;
      setDragColumns(null);
    }
  }, [deals]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Space picks up and drops, Escape cancels; Enter is left to open the deal.
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const stageOf = useCallback((id: UniqueIdentifier): Stage | null => {
    const column = stageOfColumn(id);
    if (column) return column;
    for (const stage of STAGES) if (columnsRef.current[stage].includes(Number(id))) return stage;
    return null;
  }, []);

  // Over a column's empty space, find the nearest card in it, so a drop lands where it's aimed.
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      const pointer = pointerWithin(args);
      const hits = pointer.length > 0 ? pointer : rectIntersection(args);
      let overId = getFirstCollision(hits, "id");
      const column = overId !== null ? stageOfColumn(overId) : null;
      if (column) {
        const ids = columnsRef.current[column];
        const cards = args.droppableContainers.filter((c) => ids.includes(Number(c.id)));
        if (cards.length > 0) {
          const nearest = closestCenter({ ...args, droppableContainers: cards })[0]?.id;
          // Below the last card is the bottom of the column.
          const last = args.droppableRects.get(ids[ids.length - 1]);
          const pointerY = args.pointerCoordinates?.y;
          const belowLast = last && pointerY !== undefined && pointerY > last.bottom;
          if (nearest !== undefined && !belowLast) overId = nearest;
        }
      }
      return overId !== null ? [{ id: overId }] : [];
    },
    [],
  );

  const where = (id: number, stage: Stage, ids: number[]): Where => ({
    name: byId.get(id)?.name ?? "The deal",
    stage,
    position: ids.indexOf(id) + 1,
    count: ids.length,
  });

  /** Where the card would land if dropped over `overId` now. */
  const landing = (id: number, overId: UniqueIdentifier): Where | null => {
    const stage = stageOf(overId);
    if (!stage) return null;
    const ids = columnsRef.current[stage];
    if (ids.includes(id)) {
      const overIndex = stageOfColumn(overId) ? ids.length - 1 : ids.indexOf(Number(overId));
      return where(id, stage, arrayMove(ids, ids.indexOf(id), Math.max(0, overIndex)));
    }
    const others = [...ids];
    const overIndex = stageOfColumn(overId) ? others.length : others.indexOf(Number(overId));
    others.splice(Math.max(0, overIndex), 0, id);
    return where(id, stage, others);
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const stage = stageOf(active.id);
      return stage ? announce.pickedUp(where(Number(active.id), stage, base[stage])) : undefined;
    },
    onDragOver: ({ active, over }) => {
      // Right after pickup the card is over itself: "Picked up" has already said where it is.
      if (over?.id === active.id) return undefined;
      const spot = over ? landing(Number(active.id), over.id) : null;
      return spot ? announce.movedTo(spot) : undefined;
    },
    onDragEnd: ({ active, over }) => {
      const spot = over ? landing(Number(active.id), over.id) : null;
      return spot ? announce.dropped(spot) : undefined;
    },
    onDragCancel: ({ active }) => {
      const deal = byId.get(Number(active.id));
      return deal ? announce.cancelled(where(deal.id, deal.stage, base[deal.stage])) : undefined;
    },
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(Number(active.id));
    setDragColumns(base);
  };

  // Moving into another column opens a gap there, where the card would land.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = stageOf(active.id);
    const to = stageOf(over.id);
    if (!from || !to || from === to) return;
    const id = Number(active.id);
    setDragColumns((current) => {
      const cols = current ?? base;
      const target = cols[to].filter((x) => x !== id);
      let index = stageOfColumn(over.id) ? target.length : target.indexOf(Number(over.id));
      if (index < 0) index = target.length;
      const translated = active.rect.current.translated;
      if (!stageOfColumn(over.id) && translated && translated.top > over.rect.top + over.rect.height / 2) index += 1;
      target.splice(index, 0, id);
      return { ...cols, [from]: cols[from].filter((x) => x !== id), [to]: target };
    });
  };

  const finish = (keep?: Columns) => {
    setActiveId(null);
    setDragColumns(keep ?? null);
    // The click that ends a drag mustn't open the deal.
    justDropped.current = true;
    window.setTimeout(() => {
      justDropped.current = false;
    }, 0);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = Number(active.id);
    const deal = byId.get(id);
    const stage = stageOf(id);
    if (!over || !deal || !stage) {
      finish();
      return;
    }
    let ids = columnsRef.current[stage];
    if (stageOf(over.id) === stage) {
      const overIndex = stageOfColumn(over.id) ? ids.length - 1 : ids.indexOf(Number(over.id));
      if (overIndex >= 0) ids = arrayMove(ids, ids.indexOf(id), overIndex);
    }
    const index = ids.indexOf(id);
    if (stage === deal.stage && index === base[deal.stage].indexOf(id)) {
      finish();
      return;
    }
    finish({ ...columnsRef.current, [stage]: ids });
    waitingForCache.current = true;
    // A card dropped below a collapsed list's last row opens the list, so it stays in view.
    if (isClosed(stage) && index >= VISIBLE_ROWS) setExpanded((e) => ({ ...e, [stage]: true }));
    move(id, stage, index);
  };

  const open = (id: number) => {
    if (!justDropped.current && activeId === null) navigate(`/deals/${id}`);
  };

  const openValue = useMemo(
    () => OPEN_STAGES.reduce((sum, stage) => sum + columnTotals(grouped[stage]).value, 0),
    [grouped],
  );
  const active = activeId !== null ? byId.get(activeId) : undefined;
  const activeStage = activeId !== null ? stageOf(activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => finish()}
    >
      <div className="board" aria-label="Deals by stage" role="group">
        {STAGES.map((stage) => {
          let ids = columns[stage];
          if (!expanded[stage]) {
            const shown = ids.slice(0, VISIBLE_ROWS);
            if (activeId !== null && ids.includes(activeId) && !shown.includes(activeId)) shown.push(activeId);
            ids = shown;
          }
          return (
            <Column
              key={stage}
              stage={stage}
              deals={ids.map((id) => byId.get(id)!).filter(Boolean)}
              totals={columnTotals(grouped[stage])}
              openValue={openValue}
              expanded={expanded[stage]}
              onExpand={() => setExpanded((e) => ({ ...e, [stage]: true }))}
              onAdd={() => onAdd(stage)}
              onOpen={open}
            />
          );
        })}
      </div>
      <DragOverlay dropAnimation={dropAnimation}>
        {active ? (
          activeStage && isClosed(activeStage) ? (
            <ClosedRow deal={active} overlay />
          ) : (
            <DealCard deal={active} overlay />
          )
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
