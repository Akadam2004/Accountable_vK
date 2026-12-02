import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { formatDate, isLate, todayISO } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { STAGE_NAMES, stageRank, type Stage } from "../../lib/stages";
import { useTableUrlState } from "../../lib/tableState";
import { Button } from "../../ui/Button";
import { DataTable, type TableHandle } from "../../ui/DataTable";
import { DeleteRecordDialog } from "../../ui/DeleteRecordDialog";
import { LateBadge } from "../../ui/LateBadge";
import { PageHeader } from "../../ui/PageHeader";
import { SearchBox } from "../../ui/SearchBox";
import { StageBadge } from "../../ui/StageBadge";
import { ExportButton } from "../export/ExportButton";
import { useDeals, type Deal } from "./api";
import { DealFormPanel } from "./DealForm";

/** The close date, in Raspberry with the Late badge when the deal is late (spec T5). */
export function CloseDate({
  deal,
  today = todayISO(),
}: {
  deal: Pick<Deal, "stage" | "close_date">;
  today?: string;
}) {
  if (!deal.close_date) return <span className="cell-muted">No date</span>;
  if (isLate(deal, today)) {
    return (
      <span className="cell-late">
        <span className="num late-text">{formatDate(deal.close_date)}</span>
        <LateBadge />
      </span>
    );
  }
  return <span className="num">{formatDate(deal.close_date)}</span>;
}

const COLUMNS: ColumnDef<Deal, unknown>[] = [
  { accessorKey: "name", header: "Name", meta: { kind: "name", searchable: true } },
  {
    accessorKey: "organization_name",
    header: "Organization",
    meta: { searchable: true },
    cell: (c) => c.getValue() ?? <span className="cell-muted">None</span>,
  },
  {
    accessorKey: "contact_name",
    header: "Main contact",
    meta: { searchable: true },
    cell: (c) => c.getValue() ?? <span className="cell-muted">None</span>,
  },
  {
    id: "stage",
    accessorFn: (d) => STAGE_NAMES[d.stage],
    header: "Stage",
    meta: { searchable: true },
    cell: (c) => <StageBadge stage={c.row.original.stage as Stage} />,
    sortingFn: (a, b) => stageRank(a.original.stage) - stageRank(b.original.stage),
  },
  {
    accessorKey: "value",
    header: "Value",
    meta: { kind: "number" },
    cell: (c) => formatMoney(c.getValue() as number),
  },
  {
    accessorKey: "probability",
    header: "Probability",
    meta: { kind: "number" },
    cell: (c) => `${c.getValue()}%`,
  },
  {
    accessorKey: "close_date",
    header: "Close date",
    cell: (c) => <CloseDate deal={c.row.original} />,
  },
];

export function DealsPage() {
  const deals = useDeals();
  const table = useTableUrlState();
  const tableHandle = useRef<TableHandle>(null);
  const [form, setForm] = useState<{ open: boolean; deal?: Deal }>({ open: false });
  const [deleting, setDeleting] = useState<{ open: boolean; deal: Deal } | null>(null);
  const add = () => setForm({ open: true });

  return (
    <>
      <PageHeader title="Deals">
        <ExportButton
          kind="deals"
          noun={["deal", "deals"]}
          table={tableHandle}
          disabled={!deals.isSuccess}
        />
        <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={add}>
          Add deal
        </Button>
      </PageHeader>
      <div className="toolbar">
        <SearchBox label="Search deals" value={table.q} onChange={table.setQuery} />
      </div>
      {deals.isPending ? (
        <p className="muted loading">Loading deals.</p>
      ) : deals.isError ? (
        <p className="form-error">{deals.error.message}</p>
      ) : (
        <DataTable
          handle={tableHandle}
          label="Deals"
          data={deals.data}
          columns={COLUMNS}
          getRowId={(d) => String(d.id)}
          getName={(d) => d.name}
          getHref={(d) => `/deals/${d.id}`}
          search={table.q}
          sort={table.sort}
          dir={table.dir}
          onSort={table.toggleSort}
          onEdit={(deal) => setForm({ open: true, deal })}
          onDelete={(deal) => setDeleting({ open: true, deal })}
          noun={["deal", "deals"]}
          emptyText="No deals yet."
          emptyAction={
            <Button variant="ghost" onClick={add}>
              Add deal
            </Button>
          }
        />
      )}
      <DealFormPanel
        open={form.open}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
        deal={form.deal}
      />
      {deleting && (
        <DeleteRecordDialog
          kind="deal"
          id={deleting.deal.id}
          name={deleting.deal.name}
          version={deleting.deal.version}
          open={deleting.open}
          onOpenChange={(open) => setDeleting((current) => current && { ...current, open })}
        />
      )}
    </>
  );
}
