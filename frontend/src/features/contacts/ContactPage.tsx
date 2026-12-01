import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../../lib/api";
import { formatMoney } from "../../lib/money";
import type { Stage } from "../../lib/stages";
import { Button } from "../../ui/Button";
import { DataTable } from "../../ui/DataTable";
import { DeleteRecordDialog } from "../../ui/DeleteRecordDialog";
import { Panel } from "../../ui/Panel";
import { RecordHeader, RecordProblem } from "../../ui/RecordHeader";
import { RecordHistory } from "../../ui/RecordHistory";
import { StageBadge } from "../../ui/StageBadge";
import { StatusBadge } from "../../ui/StatusBadge";
import { TimelinePanel } from "../activities/Timeline";
import { useContact, type ContactDetail } from "./api";
import { ContactFormPanel } from "./ContactForm";

type ContactDeal = ContactDetail["deals"][number];

const DEAL_COLUMNS: ColumnDef<ContactDeal, unknown>[] = [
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
];

export function ContactPage() {
  const id = Number(useParams().id);
  const contact = useContact(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (contact.isPending) return <p className="muted loading">Loading the contact.</p>;
  // While the edit form is open it says when someone else has deleted the contact
  // (spec 2.1h), so the page stays behind it until it closes.
  const person = contact.isError && !editing ? undefined : contact.data;
  if (!person) {
    const missing = contact.error instanceof ApiError && contact.error.status === 404;
    return (
      <RecordProblem
        message={missing ? "That contact doesn't exist." : (contact.error?.message ?? "")}
        back="/contacts"
        backLabel="Back to contacts"
      />
    );
  }

  return (
    <>
      <RecordHeader
        back="/contacts"
        backLabel="Contacts"
        title={person.name}
        badges={<StatusBadge status={person.status} />}
      />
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
                <dt>Organization</dt>
                <dd>
                  {person.organization ? (
                    <Link className="link" to={`/organizations/${person.organization.id}`}>
                      {person.organization.name}
                    </Link>
                  ) : (
                    <span className="muted">No organization</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Job title</dt>
                <dd>{person.job_title ?? <span className="muted">None</span>}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>
                  {person.email ? (
                    <a className="link" href={`mailto:${person.email}`}>
                      {person.email}
                    </a>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{person.phone ?? <span className="muted">None</span>}</dd>
              </div>
            </dl>
            <RecordHistory record={person} />
          </Panel>
          <Panel title={`Deals (${person.deals.length})`} titleId="deals-title">
            <DataTable
              compact
              label="Deals"
              data={person.deals}
              columns={DEAL_COLUMNS}
              getRowId={(d) => String(d.id)}
              getName={(d) => d.name}
              getHref={(d) => `/deals/${d.id}`}
              noun={["deal", "deals"]}
              emptyText="Not the main contact for any deal."
            />
          </Panel>
        </div>
        <div className="record__main">
          <TimelinePanel context="contact" id={person.id} defaults={{ contact_id: person.id }} />
        </div>
      </div>
      <ContactFormPanel open={editing} onOpenChange={setEditing} contact={person} />
      <DeleteRecordDialog
        kind="contact"
        id={person.id}
        name={person.name}
        version={person.version}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </>
  );
}
