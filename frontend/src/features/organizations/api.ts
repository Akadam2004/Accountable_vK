import { useMutation, useQuery } from "@tanstack/react-query";
import { get, patch, post } from "../../lib/api";
import type { Stage, Status } from "../../lib/stages";
import type { Recorded } from "../../ui/RecordHistory";

export type Organization = Recorded & {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
  open_value: number;
};

export type OrganizationDetail = Organization & {
  contacts: {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    job_title: string | null;
    status: Status;
  }[];
  deals: {
    id: number;
    name: string;
    stage: Stage;
    value: number;
    probability: number;
    close_date: string | null;
    contact_id: number | null;
    contact_name: string | null;
  }[];
};

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};

export function useOrganizations() {
  return useQuery({
    queryKey: ["organizations"],
    queryFn: () => get<Organization[]>("/organizations"),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ["organizations", id],
    queryFn: () => get<OrganizationDetail>(`/organizations/${id}`),
  });
}

/** An edit sends the version it started from (spec 2.1h). */
export function useSaveOrganization() {
  return useMutation({
    mutationFn: ({
      id,
      version,
      input,
    }: {
      id?: number;
      version?: number;
      input: OrganizationInput;
    }) =>
      id
        ? patch<OrganizationDetail>(`/organizations/${id}`, { ...input, version })
        : post<OrganizationDetail>("/organizations", input),
  });
}
