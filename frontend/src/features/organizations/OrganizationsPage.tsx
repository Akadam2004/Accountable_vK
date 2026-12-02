import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { formatMoney } from "../../lib/money";
import { useTableUrlState } from "../../lib/tableState";
import { Button } from "../../ui/Button";
import { DataTable, type TableHandle } from "../../ui/DataTable";
import { DeleteRecordDialog } from "../../ui/DeleteRecordDialog";
import { PageHeader } from "../../ui/PageHeader";
import { SearchBox } from "../../ui/SearchBox";
import { ExportButton } from "../export/ExportButton";
import { useOrganizations, type Organization } from "./api";
import { OrganizationFormPanel } from "./OrganizationForm";

const COLUMNS: ColumnDef<Organization, unknown>[] = [
  { accessorKey: "name", header: "Name", meta: { kind: "name", searchable: true } },
  { accessorKey: "industry", header: "Industry", meta: { searchable: true } },
  {
    accessorKey: "website",
    header: "Website",
    meta: { searchable: true },
    cell: (c) => c.getValue() ?? "",
  },
  { accessorKey: "contact_count", header: "Contacts", meta: { kind: "number" } },
  { accessorKey: "deal_count", header: "Deals", meta: { kind: "number" } },
  {
    accessorKey: "open_value",
    header: "Open value",
    meta: { kind: "number" },
    cell: (c) => formatMoney(c.getValue() as number),
  },
];

/** The industries in use, for the form's suggestions (spec 2.1d). */
export function industriesOf(organizations: { industry: string | null }[]): string[] {
  return [...new Set(organizations.map((o) => o.industry).filter((i): i is string => !!i))].sort();
}

export function OrganizationsPage() {
  const organizations = useOrganizations();
  const table = useTableUrlState();
  const tableHandle = useRef<TableHandle>(null);
  const [form, setForm] = useState<{ open: boolean; organization?: Organization }>({ open: false });
  const [deleting, setDeleting] = useState<{ open: boolean; organization: Organization } | null>(
    null,
  );
  const industries = useMemo(() => industriesOf(organizations.data ?? []), [organizations.data]);
  const add = () => setForm({ open: true });

  return (
    <>
      <PageHeader title="Organizations">
        <ExportButton
          kind="organizations"
          noun={["organization", "organizations"]}
          table={tableHandle}
          disabled={!organizations.isSuccess}
        />
        <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={add}>
          Add organization
        </Button>
      </PageHeader>
      <div className="toolbar">
        <SearchBox label="Search organizations" value={table.q} onChange={table.setQuery} />
      </div>
      {organizations.isPending ? (
        <p className="muted loading">Loading organizations.</p>
      ) : organizations.isError ? (
        <p className="form-error">{organizations.error.message}</p>
      ) : (
        <DataTable
          handle={tableHandle}
          label="Organizations"
          data={organizations.data}
          columns={COLUMNS}
          getRowId={(o) => String(o.id)}
          getName={(o) => o.name}
          getHref={(o) => `/organizations/${o.id}`}
          search={table.q}
          sort={table.sort}
          dir={table.dir}
          onSort={table.toggleSort}
          onEdit={(organization) => setForm({ open: true, organization })}
          onDelete={(organization) => setDeleting({ open: true, organization })}
          noun={["organization", "organizations"]}
          emptyText="No organizations yet."
          emptyAction={
            <Button variant="ghost" onClick={add}>
              Add organization
            </Button>
          }
        />
      )}
      <OrganizationFormPanel
        open={form.open}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
        organization={form.organization}
        industries={industries}
      />
      {deleting && (
        <DeleteRecordDialog
          kind="organization"
          id={deleting.organization.id}
          name={deleting.organization.name}
          version={deleting.organization.version}
          open={deleting.open}
          onOpenChange={(open) => setDeleting((current) => current && { ...current, open })}
        />
      )}
    </>
  );
}
