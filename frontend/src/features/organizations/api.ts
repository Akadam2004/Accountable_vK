import { useMutation, useQuery } from "@tanstack/react-query";
import { get, patch, post } from "../../lib/api";
import type { Stage, Status } from "../../lib/stages";

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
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

export function useSaveOrganization() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: OrganizationInput }) =>
      id
        ? patch<OrganizationDetail>(`/organizations/${id}`, input)
        : post<OrganizationDetail>("/organizations", input),
  });
}
