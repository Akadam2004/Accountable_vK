import { useMutation, type QueryKey } from "@tanstack/react-query";
import { download } from "../../lib/api";
import { saveFile } from "../../lib/saveFile";

export type ExportKind = "organizations" | "contacts" | "deals";

// An export changes nothing, so no query needs a refresh after it: an empty key matches them all.
const REFRESH_NOTHING: QueryKey[] = [[]];

async function downloadAndSave(path: string, method: "GET" | "POST", body?: unknown) {
  const { blob, filename } = await download(path, method, body);
  saveFile(blob, filename);
}

/** Saves a CSV of the records with these ids, in this order (spec E1, A14). */
export function useExportRows(kind: ExportKind) {
  return useMutation({
    mutationFn: (ids: number[]) => downloadAndSave(`/export/${kind}`, "POST", { ids }),
    meta: { skipRefresh: REFRESH_NOTHING },
  });
}

/** Saves the .zip of every record (spec E2, A15). */
export function useExportAll() {
  return useMutation({
    mutationFn: () => downloadAndSave("/export", "GET"),
    meta: { skipRefresh: REFRESH_NOTHING },
  });
}
