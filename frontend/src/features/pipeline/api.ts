import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { post } from "../../lib/api";
import { todayISO } from "../../lib/dates";
import type { Stage } from "../../lib/stages";
import { useToast } from "../../ui/Toaster";
import type { Deal, DealDetail } from "../deals/api";
import { moveDeal } from "./pipeline";

export const MOVE_FAILED = "Couldn't save the move. The deal is back where it was.";

type Move = { id: number; stage: Stage; index: number; previous: Deal[] | undefined };

/**
 * A pipeline move. The deals cache changes at once, so the card and every total move
 * straight away; the move is saved in the background, and if the save fails the cache
 * goes back and a toast says so (spec P6). The refresh after every change then shows
 * the server's order.
 */
export function useMoveDeal() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: ({ id, stage, index }: Move) => post<DealDetail>(`/deals/${id}/move`, { stage, index }),
    // A refresh already on its way would bring back the old order, so stop it, keeping the move.
    onMutate: () => queryClient.cancelQueries({ queryKey: ["deals"], exact: true }, { revert: false }),
    onError: (_error, { previous }) => {
      if (previous) queryClient.setQueryData(["deals"], previous);
      toast(MOVE_FAILED, "error");
    },
  });

  return useCallback(
    (id: number, stage: Stage, index: number) => {
      const previous = queryClient.getQueryData<Deal[]>(["deals"]);
      if (previous) queryClient.setQueryData(["deals"], moveDeal(previous, id, stage, index, todayISO()));
      mutation.mutate({ id, stage, index, previous });
    },
    [queryClient, mutation],
  );
}
