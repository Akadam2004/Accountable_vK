import { useMutation, useQuery, type QueryKey } from "@tanstack/react-query";
import { get, patch, post } from "../../lib/api";
import type { Stage } from "../../lib/stages";
import type { Recorded } from "../../ui/RecordHistory";

export type ActivityType = "note" | "call" | "email";

export type Activity = Recorded & {
  id: number;
  type: ActivityType | "stage_change";
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_name: string | null;
  from_stage: Stage | null;
  to_stage: Stage | null;
};

export type ActivityInput = {
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  contact_id: number | null;
  deal_id: number | null;
};

export type ActivityFilter = { contact_id?: number; deal_id?: number; organization_id?: number };

export function useActivities(filter: ActivityFilter = {}) {
  const params = new URLSearchParams();
  if (filter.contact_id !== undefined) params.set("contact_id", String(filter.contact_id));
  if (filter.deal_id !== undefined) params.set("deal_id", String(filter.deal_id));
  if (filter.organization_id !== undefined)
    params.set("organization_id", String(filter.organization_id));
  const query = params.toString();
  return useQuery({
    queryKey: ["activities", filter],
    queryFn: () => get<Activity[]>(`/activities${query ? `?${query}` : ""}`),
  });
}

/** An edit sends the version it started from (spec 2.1h). */
export function useSaveActivity() {
  return useMutation({
    mutationFn: ({
      id,
      version,
      input,
    }: {
      id?: number;
      version?: number;
      input: ActivityInput;
    }) =>
      id
        ? patch<Activity>(`/activities/${id}`, { ...input, version })
        : post<Activity>("/activities", input),
  });
}

/**
 * Ticks or unticks a follow-up. It sends no version, since it sets one thing and can't undo
 * anyone else's edit (spec 2.1h). `skipRefresh` holds back queries that shouldn't refresh
 * straight away: the dashboard keeps a ticked follow-up in view for a moment first.
 */
export function useSetDone({ skipRefresh }: { skipRefresh?: QueryKey[] } = {}) {
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      patch<Activity>(`/activities/${id}`, { done }),
    meta: skipRefresh ? { skipRefresh } : undefined,
  });
}

export const TYPE_NAMES: Record<Activity["type"], string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};
