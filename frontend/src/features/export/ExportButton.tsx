import { Download } from "lucide-react";
import type { RefObject } from "react";
import { Button } from "../../ui/Button";
import type { TableHandle } from "../../ui/DataTable";
import { useToast } from "../../ui/Toaster";
import { useExportRows, type ExportKind } from "./api";

type Props = {
  kind: ExportKind;
  noun: [string, string];
  /** The table whose rows are exported: the ones it shows, in the order it shows them. */
  table: RefObject<TableHandle | null>;
  /** True until the list has loaded, since there's no table to read the rows from. */
  disabled: boolean;
};

/** "Export" in a table's header row, before the Add button (spec E1, E6). */
export function ExportButton({ kind, noun: [one, many], table, disabled }: Props) {
  const exportRows = useExportRows(kind);
  const toast = useToast();

  const exportShownRows = () => {
    const ids = (table.current?.shownIds() ?? []).map(Number);
    exportRows.mutate(ids, {
      onSuccess: () => toast(`Exported ${ids.length} ${ids.length === 1 ? one : many}`),
      onError: (error) => toast(error.message, "error"),
    });
  };

  return (
    <Button
      icon={<Download size={16} aria-hidden="true" />}
      disabled={disabled || exportRows.isPending}
      onClick={exportShownRows}
    >
      {exportRows.isPending ? "Exporting" : "Export"}
    </Button>
  );
}
