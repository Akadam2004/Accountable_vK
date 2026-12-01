import { useMutation, useQuery } from "@tanstack/react-query";
import { get, patch, post } from "../../lib/api";
import type { Stage } from "../../lib/stages";
import type { Recorded } from "../../ui/RecordHistory";

export type Deal = Recorded & {
  id: number;
  name: string;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
  position: number;
  furthest_stage: Stage;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
};

export type DealDetail = Deal & {
  organization: { id: number; name: string } | null;
  contact: { id: number; name: string; email: string | null; phone: string | null } | null;
};

export type DealInput = {
  name: string;
  stage: Stage;
  value: number;
  probability: number | null;
  close_date: string | null;
  organization_id: number | null;
  contact_id: number | null;
};

export function useDeals() {
  return useQuery({ queryKey: ["deals"], queryFn: () => get<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: ["deals", id], queryFn: () => get<DealDetail>(`/deals/${id}`) });
}

/** An edit sends the version it started from (spec 2.1h). */
export function useSaveDeal() {
  return useMutation({
    mutationFn: ({ id, version, input }: { id?: number; version?: number; input: DealInput }) =>
      id
        ? patch<DealDetail>(`/deals/${id}`, { ...input, version })
        : post<DealDetail>("/deals", input),
  });
}
