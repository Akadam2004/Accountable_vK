// Search, sort and filter kept in the URL, so a refresh keeps them (spec T6).

import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import { Echoes } from "./echoes";

export type SortDirection = "asc" | "desc";
export type SortState = { sort: string | null; dir: SortDirection };

/** Clicking a heading sorts ascending, and clicking it again reverses the sort. */
export function nextSort(current: SortState, column: string): SortState {
  if (current.sort === column) {
    return { sort: column, dir: current.dir === "asc" ? "desc" : "asc" };
  }
  return { sort: column, dir: "asc" };
}

export function useTableUrlState() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const sort = params.get("sort");
  const dir: SortDirection = params.get("dir") === "desc" ? "desc" : "asc";
  const status = params.get("status") ?? "all";

  // React Router applies a change to the address a moment later, so a second change made
  // straight after the first (picking a status, then typing a search) must build on the
  // first, not on the address as it was. `latest` holds the last address asked for, and
  // an older one of ours arriving late doesn't replace it.
  const latest = useRef(params);
  const echoes = useRef(new Echoes());
  useEffect(() => {
    const ours = echoes.current.isEcho(params.toString());
    if (!ours || !echoes.current.waiting) latest.current = params;
  }, [params]);

  const update = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(latest.current);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      latest.current = next;
      echoes.current.sent(next.toString());
      setParams(next, { replace: true });
    },
    [setParams],
  );

  const setQuery = useCallback((value: string) => update({ q: value }), [update]);
  const toggleSort = useCallback(
    (column: string) => {
      const next = nextSort({ sort, dir }, column);
      update({ sort: next.sort, dir: next.dir });
    },
    [sort, dir, update],
  );
  const setStatus = useCallback(
    (value: string) => update({ status: value === "all" ? null : value }),
    [update],
  );

  return { q, sort, dir, status, setQuery, toggleSort, setStatus };
}
