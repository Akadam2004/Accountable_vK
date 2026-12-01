import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { get } from "../../lib/api";
import type { Stage } from "../../lib/stages";

type Group<T> = { total: number; results: ({ id: number; name: string } & T)[] };

/** What `GET /api/search?q=` answers (spec A12). */
export type SearchResults = {
  organizations: Group<{ industry: string | null }>;
  contacts: Group<{ organization_name: string | null }>;
  deals: Group<{ organization_name: string | null; stage: Stage }>;
};

/**
 * The matches for what's typed, already trimmed (S6). Each text has its own query, so a slow
 * reply to an older text can't replace a newer one. While a new text is on its way, the last
 * results stay on screen rather than flicker.
 */
export function useSearch(text: string) {
  return useQuery({
    queryKey: ["search", text],
    queryFn: () => get<SearchResults>(`/search?q=${encodeURIComponent(text)}`),
    enabled: text !== "",
    placeholderData: keepPreviousData,
  });
}
