import { useMutation, useQuery } from "@tanstack/react-query";
import { get, patch, post } from "../../lib/api";
import type { Stage, Status } from "../../lib/stages";
import type { Recorded } from "../../ui/RecordHistory";

export type Contact = Recorded & {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

export type ContactDetail = Contact & {
  organization: { id: number; name: string } | null;
  deals: {
    id: number;
    name: string;
    stage: Stage;
    value: number;
    probability: number;
    close_date: string | null;
    organization_id: number | null;
    organization_name: string | null;
  }[];
};

export type ContactInput = {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: Status;
};

export function useContacts() {
  return useQuery({ queryKey: ["contacts"], queryFn: () => get<Contact[]>("/contacts") });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: ["contacts", id],
    queryFn: () => get<ContactDetail>(`/contacts/${id}`),
  });
}

/** An edit sends the version it started from (spec 2.1h). */
export function useSaveContact() {
  return useMutation({
    mutationFn: ({ id, version, input }: { id?: number; version?: number; input: ContactInput }) =>
      id
        ? patch<ContactDetail>(`/contacts/${id}`, { ...input, version })
        : post<ContactDetail>("/contacts", input),
  });
}
