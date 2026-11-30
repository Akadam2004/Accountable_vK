import { useMutation, useQuery } from "@tanstack/react-query";
import { get, patch, post } from "../../lib/api";
import type { Stage, Status } from "../../lib/stages";

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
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

export function useSaveContact() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: ContactInput }) =>
      id ? patch<ContactDetail>(`/contacts/${id}`, input) : post<ContactDetail>("/contacts", input),
  });
}
