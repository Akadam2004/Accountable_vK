import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { post } from "../../lib/api";
import { todayISO } from "../../lib/dates";
import type { Stage } from "../../lib/stages";
import { useToast } from "../../ui/Toaster";
import type { Deal, DealDetail } from "../deals/api";
import { cardAbove, moveDeal, undoMove, type PendingMove } from "./pipeline";

export const MOVE_FAILED = "Couldn't save the move. The deal is back where it was.";

/** Moves share a key, so the refresh after a change waits for the last of them. */
export const MOVE_KEY = ["move-deal"];

type Move = PendingMove<Deal>;

/**
 * A pipeline move. The deals cache changes at once, so the card and every total move
 * straight away; the move is saved in the background, and if the save fails the card
 * goes back and a toast says so (spec P6).
 *
 * Moves made in quick succession are saved one after another, in the order they were
 * made, so the server ends up with the same order as the board. A failed move undoes
 * only itself: any moves made after it stay on the board. The refresh after a change
 * waits until the last move is saved (see `queryClient.ts`), so a card never jumps back
 * to an older place while a later move is still on its way.
 */
export function useMoveDeal() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const pending = useRef<Move[]>([]);
  const nextSeq = useRef(0);

  const mutation = useMutation({
    mutationKey: MOVE_KEY,
    scope: { id: "move-deal" },
    mutationFn: ({ id, stage, afterId }: Move) =>
      post<DealDetail>(`/deals/${id}/move`, { stage, after_id: afterId }),
    // A refresh already on its way would bring back the old order, so stop it, keeping the move.
    onMutate: () =>
      queryClient.cancelQueries({ queryKey: ["deals"], exact: true }, { revert: false }),
    onError: (_error, move) => {
      const undone = undoMove(pending.current, move.seq, todayISO());
      pending.current = undone.pending;
      if (undone.deals) queryClient.setQueryData(["deals"], undone.deals);
      toast(MOVE_FAILED, "error");
    },
    onSettled: (_data, _error, move) => {
      pending.current = pending.current.filter((m) => m.seq !== move.seq);
    },
  });

  return useCallback(
    (id: number, stage: Stage, index: number) => {
      const previous = queryClient.getQueryData<Deal[]>(["deals"]);
      const moved = previous && moveDeal(previous, id, stage, index, todayISO());
      if (moved) queryClient.setQueryData(["deals"], moved);
      // The card above it on the board as it looks after the move (spec A4).
      const afterId = moved ? cardAbove(moved, id) : null;
      const move: Move = { seq: nextSeq.current++, id, stage, index, afterId, previous };
      pending.current = [...pending.current, move];
      mutation.mutate(move);
    },
    [queryClient, mutation],
  );
}
