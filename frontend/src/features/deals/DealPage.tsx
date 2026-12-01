import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../../lib/api";
import { formatMoney, expectedRevenue } from "../../lib/money";
import { Button } from "../../ui/Button";
import { DeleteRecordDialog } from "../../ui/DeleteRecordDialog";
import { Panel } from "../../ui/Panel";
import { RecordHeader, RecordProblem } from "../../ui/RecordHeader";
import { RecordHistory } from "../../ui/RecordHistory";
import { StageBadge } from "../../ui/StageBadge";
import { TimelinePanel } from "../activities/Timeline";
import { useDeal } from "./api";
import { closeDateLabel, DealFormPanel } from "./DealForm";
import { CloseDate } from "./DealsPage";

export function DealPage() {
  const id = Number(useParams().id);
  const deal = useDeal(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (deal.isPending) return <p className="muted loading">Loading the deal.</p>;
  // While the edit form is open it says when someone else has deleted the deal
  // (spec 2.1h), so the page stays behind it until it closes.
  const d = deal.isError && !editing ? undefined : deal.data;
  if (!d) {
    const missing = deal.error instanceof ApiError && deal.error.status === 404;
    return (
      <RecordProblem
        message={missing ? "That deal doesn't exist." : (deal.error?.message ?? "")}
        back="/deals"
        backLabel="Back to deals"
      />
    );
  }

  return (
    <>
      <RecordHeader
        back="/deals"
        backLabel="Deals"
        title={d.name}
        badges={<StageBadge stage={d.stage} />}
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
                <dt>Stage</dt>
                <dd>
                  <StageBadge stage={d.stage} />
                </dd>
              </div>
              <div>
                <dt>Value</dt>
                <dd className="num">{formatMoney(d.value)}</dd>
              </div>
              <div>
                <dt>Probability</dt>
                <dd className="num">{d.probability}%</dd>
              </div>
              <div>
                <dt>Expected revenue</dt>
                <dd className="num">{formatMoney(expectedRevenue([d]))}</dd>
              </div>
              <div>
                <dt>{closeDateLabel(d.stage)}</dt>
                <dd>
                  <CloseDate deal={d} />
                </dd>
              </div>
              <div>
                <dt>Organization</dt>
                <dd>
                  {d.organization ? (
                    <Link className="link" to={`/organizations/${d.organization.id}`}>
                      {d.organization.name}
                    </Link>
                  ) : (
                    <span className="muted">No organization</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Main contact</dt>
                <dd>
                  {d.contact ? (
                    <Link className="link" to={`/contacts/${d.contact.id}`}>
                      {d.contact.name}
                    </Link>
                  ) : (
                    <span className="muted">No main contact</span>
                  )}
                </dd>
              </div>
            </dl>
            <RecordHistory record={d} />
          </Panel>
        </div>
        <div className="record__main">
          <TimelinePanel
            context="deal"
            id={d.id}
            defaults={{ deal_id: d.id, contact_id: d.contact_id }}
          />
        </div>
      </div>
      <DealFormPanel open={editing} onOpenChange={setEditing} deal={d} />
      <DeleteRecordDialog
        kind="deal"
        id={d.id}
        name={d.name}
        version={d.version}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </>
  );
}
