import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { STATUSES, STATUS_NAMES, type Status } from "../../lib/stages";
import { useTableUrlState } from "../../lib/tableState";
import { Button } from "../../ui/Button";
import { DataTable, type TableHandle } from "../../ui/DataTable";
import { DeleteRecordDialog } from "../../ui/DeleteRecordDialog";
import { PageHeader } from "../../ui/PageHeader";
import { SearchBox } from "../../ui/SearchBox";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { StatusBadge } from "../../ui/StatusBadge";
import { ExportButton } from "../export/ExportButton";
import { useContacts, type Contact } from "./api";
import { ContactFormPanel } from "./ContactForm";

const COLUMNS: ColumnDef<Contact, unknown>[] = [
  { accessorKey: "name", header: "Name", meta: { kind: "name", searchable: true } },
  {
    accessorKey: "organization_name",
    header: "Organization",
    meta: { searchable: true },
    cell: (c) => c.getValue() ?? <span className="cell-muted">No organization</span>,
  },
  { accessorKey: "job_title", header: "Job title", meta: { searchable: true } },
  { accessorKey: "email", header: "Email", meta: { searchable: true } },
  { accessorKey: "phone", header: "Phone", meta: { searchable: true } },
  {
    accessorKey: "status",
    header: "Status",
    cell: (c) => <StatusBadge status={c.getValue() as Status} />,
    sortingFn: (a, b) => STATUSES.indexOf(a.original.status) - STATUSES.indexOf(b.original.status),
  },
];

const FILTERS = [
  { value: "all", label: "All" },
  ...STATUSES.map((status) => ({ value: status, label: STATUS_NAMES[status] })),
];

export function ContactsPage() {
  const contacts = useContacts();
  const table = useTableUrlState();
  const tableHandle = useRef<TableHandle>(null);
  const [form, setForm] = useState<{ open: boolean; contact?: Contact }>({ open: false });
  const [deleting, setDeleting] = useState<{ open: boolean; contact: Contact } | null>(null);
  const add = () => setForm({ open: true });

  // The status filter combines with the search (spec T4).
  const shown = useMemo(
    () => (contacts.data ?? []).filter((c) => table.status === "all" || c.status === table.status),
    [contacts.data, table.status],
  );

  return (
    <>
      <PageHeader title="Contacts">
        <ExportButton
          kind="contacts"
          noun={["contact", "contacts"]}
          table={tableHandle}
          disabled={!contacts.isSuccess}
        />
        <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={add}>
          Add contact
        </Button>
      </PageHeader>
      <div className="toolbar">
        <SearchBox label="Search contacts" value={table.q} onChange={table.setQuery} />
        <SegmentedControl
          label="Status"
          value={table.status}
          options={FILTERS}
          onChange={table.setStatus}
        />
      </div>
      {contacts.isPending ? (
        <p className="muted loading">Loading contacts.</p>
      ) : contacts.isError ? (
        <p className="form-error">{contacts.error.message}</p>
      ) : (
        <DataTable
          handle={tableHandle}
          label="Contacts"
          data={shown}
          columns={COLUMNS}
          getRowId={(c) => String(c.id)}
          getName={(c) => c.name}
          getHref={(c) => `/contacts/${c.id}`}
          search={table.q}
          sort={table.sort}
          dir={table.dir}
          onSort={table.toggleSort}
          onEdit={(contact) => setForm({ open: true, contact })}
          onDelete={(contact) => setDeleting({ open: true, contact })}
          noun={["contact", "contacts"]}
          emptyText={table.status === "all" ? "No contacts yet." : "No contacts with this status."}
          emptyAction={
            <Button variant="ghost" onClick={add}>
              Add contact
            </Button>
          }
        />
      )}
      <ContactFormPanel
        open={form.open}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
        contact={form.contact}
        defaults={table.status !== "all" ? { status: table.status as Status } : undefined}
      />
      {deleting && (
        <DeleteRecordDialog
          kind="contact"
          id={deleting.contact.id}
          name={deleting.contact.name}
          version={deleting.contact.version}
          open={deleting.open}
          onOpenChange={(open) => setDeleting((current) => current && { ...current, open })}
        />
      )}
    </>
  );
}
