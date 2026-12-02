import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useParams } from "react-router";
import { ApiError } from "../../lib/api";
import { formatMoney } from "../../lib/money";
import type { Stage, Status } from "../../lib/stages";
import { Button } from "../../ui/Button";
import { DataTable } from "../../ui/DataTable";
import { DeleteRecordDialog } from "../../ui/DeleteRecordDialog";
import { Panel } from "../../ui/Panel";
import { RecordHeader, RecordProblem } from "../../ui/RecordHeader";
import { RecordHistory } from "../../ui/RecordHistory";
import { StageBadge } from "../../ui/StageBadge";
import { StatusBadge } from "../../ui/StatusBadge";
import { TimelinePanel } from "../activities/Timeline";
import { ContactFormPanel } from "../contacts/ContactForm";
import { DealFormPanel } from "../deals/DealForm";
import { CloseDate } from "../deals/DealsPage";
import { useOrganization, useOrganizations, type OrganizationDetail } from "./api";
import { OrganizationFormPanel } from "./OrganizationForm";
import { industriesOf } from "./OrganizationsPage";

type OrgContact = OrganizationDetail["contacts"][number];
type OrgDeal = OrganizationDetail["deals"][number];

const CONTACT_COLUMNS: ColumnDef<OrgContact, unknown>[] = [
  { accessorKey: "name", header: "Name", meta: { kind: "name" } },
  { accessorKey: "job_title", header: "Job title" },
  { accessorKey: "email", header: "Email" },
  {
    accessorKey: "status",
    header: "Status",
    cell: (c) => <StatusBadge status={c.getValue() as Status} />,
  },
];

const DEAL_COLUMNS: ColumnDef<OrgDeal, unknown>[] = [
  { accessorKey: "name", header: "Name", meta: { kind: "name" } },
  {
    accessorKey: "stage",
    header: "Stage",
    cell: (c) => <StageBadge stage={c.getValue() as Stage} />,
  },
  {
    accessorKey: "value",
    header: "Value",
    meta: { kind: "number" },
    cell: (c) => formatMoney(c.getValue() as number),
  },
  {
    accessorKey: "close_date",
    header: "Close date",
    cell: (c) => <CloseDate deal={c.row.original} />,
  },
];

function websiteHref(website: string) {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

export function OrganizationPage() {
  const id = Number(useParams().id);
  const organization = useOrganization(id);
  const all = useOrganizations();
  const industries = useMemo(() => industriesOf(all.data ?? []), [all.data]);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState<"contact" | "deal" | null>(null);
  const [addingOpen, setAddingOpen] = useState(false);

  if (organization.isPending) return <p className="muted loading">Loading the organization.</p>;
  // While the edit form is open it says when someone else has deleted the organization
  // (spec 2.1h), so the page stays behind it until it closes.
  const org = organization.isError && !editing ? undefined : organization.data;
  if (!org) {
    const missing = organization.error instanceof ApiError && organization.error.status === 404;
    return (
      <RecordProblem
        message={missing ? "That organization doesn't exist." : (organization.error?.message ?? "")}
        back="/organizations"
        backLabel="Back to organizations"
      />
    );
  }

  const add = (kind: "contact" | "deal") => {
    setAdding(kind);
    setAddingOpen(true);
  };

  return (
    <>
      <RecordHeader back="/organizations" backLabel="Organizations" title={org.name} />
      <div className="record">
        <div className="record__side">
          <Panel
            title="Details"
            titleId="details-title"
            actions={
              <>
                <Button
                  icon={<Pencil size={14} aria-hidden="true" />}
                  onClick={() => setEditing(true)}
                >
                  Edit
                </Button>
                <Button
                  icon={<Trash2 size={14} aria-hidden="true" />}
                  onClick={() => setDeleting(true)}
                >
                  Delete
                </Button>
              </>
            }
          >
            <dl className="details">
              <div>
                <dt>Industry</dt>
                <dd>{org.industry ?? <span className="muted">None</span>}</dd>
              </div>
              <div>
                <dt>Website</dt>
                <dd>
                  {org.website ? (
                    <a
                      className="link"
                      href={websiteHref(org.website)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {org.website}
                    </a>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Open deal value</dt>
                <dd className="num">{formatMoney(org.open_value)}</dd>
              </div>
              <div>
                <dt>Notes</dt>
                <dd>{org.notes ?? <span className="muted">None</span>}</dd>
              </div>
            </dl>
            <RecordHistory record={org} />
          </Panel>
        </div>
        <div className="record__main">
          <Panel
            title={`Contacts (${org.contacts.length})`}
            titleId="contacts-title"
            actions={
              <Button icon={<Plus size={14} aria-hidden="true" />} onClick={() => add("contact")}>
                Add contact
              </Button>
            }
          >
            <DataTable
              compact
              label="Contacts"
              data={org.contacts}
              columns={CONTACT_COLUMNS}
              getRowId={(c) => String(c.id)}
              getName={(c) => c.name}
              getHref={(c) => `/contacts/${c.id}`}
              noun={["contact", "contacts"]}
              emptyText="No contacts at this organization yet."
            />
          </Panel>
          <Panel
            title={`Deals (${org.deals.length})`}
            titleId="deals-title"
            actions={
              <Button icon={<Plus size={14} aria-hidden="true" />} onClick={() => add("deal")}>
                Add deal
              </Button>
            }
          >
            <DataTable
              compact
              label="Deals"
              data={org.deals}
              columns={DEAL_COLUMNS}
              getRowId={(d) => String(d.id)}
              getName={(d) => d.name}
              getHref={(d) => `/deals/${d.id}`}
              noun={["deal", "deals"]}
              emptyText="No deals with this organization yet."
            />
          </Panel>
          <TimelinePanel
            context="organization"
            id={org.id}
            organization={{ id: org.id, name: org.name }}
            defaults={{}}
          />
        </div>
      </div>

      <OrganizationFormPanel
        open={editing}
        onOpenChange={setEditing}
        organization={org}
        industries={industries}
      />
      {adding === "contact" && (
        <ContactFormPanel
          open={addingOpen}
          onOpenChange={setAddingOpen}
          defaults={{ organization_id: org.id }}
        />
      )}
      {adding === "deal" && (
        <DealFormPanel
          open={addingOpen}
          onOpenChange={setAddingOpen}
          defaults={{ organization_id: org.id }}
        />
      )}
      <DeleteRecordDialog
        kind="organization"
        id={org.id}
        name={org.name}
        version={org.version}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </>
  );
}
