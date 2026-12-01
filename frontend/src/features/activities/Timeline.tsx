import { Plus } from "lucide-react";
import { useState } from "react";
import { todayISO } from "../../lib/dates";
import { Button } from "../../ui/Button";
import { DeleteRecordDialog } from "../../ui/DeleteRecordDialog";
import { EmptyState } from "../../ui/EmptyState";
import { Panel } from "../../ui/Panel";
import { useToast } from "../../ui/Toaster";
import { useContacts } from "../contacts/api";
import { useDeals } from "../deals/api";
import { ActivityForm } from "./ActivityForm";
import { TYPE_NAMES, useActivities, useSaveActivity, useSetDone, type Activity } from "./api";
import "./activities.css";
import { TimelineEntry } from "./TimelineEntry";

type TimelineProps = {
  activities: Activity[];
  context: "contact" | "deal";
  today?: string;
  onEdit?: (activity: Activity) => void;
  onDelete?: (activity: Activity) => void;
  onToggleDone?: (activity: Activity, done: boolean) => void;
};

/** Entries newest first on a vertical line (spec R4). */
export function Timeline({
  activities,
  context,
  today = todayISO(),
  onEdit,
  onDelete,
  onToggleDone,
}: TimelineProps) {
  const newestFirst = [...activities].sort(
    (a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.id - a.id,
  );
  return (
    <ol className="timeline" aria-label="Timeline">
      {newestFirst.map((activity) => (
        <TimelineEntry
          key={activity.id}
          activity={activity}
          context={context}
          today={today}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleDone={onToggleDone}
        />
      ))}
    </ol>
  );
}

type PanelProps = {
  context: "contact" | "deal";
  id: number;
  /** The links a new activity starts with (spec 2.1f). */
  defaults: { contact_id?: number | null; deal_id?: number | null };
};

/** The timeline on a contact or deal page, with "Log activity" and its inline form. */
export function TimelinePanel({ context, id, defaults }: PanelProps) {
  const activities = useActivities(context === "contact" ? { contact_id: id } : { deal_id: id });
  const contacts = useContacts();
  const deals = useDeals();
  const save = useSaveActivity();
  const setDone = useSetDone();
  const toast = useToast();
  const [form, setForm] = useState<{ activity?: Activity } | null>(null);
  const [deleting, setDeleting] = useState<{ activity: Activity; open: boolean } | null>(null);

  return (
    <Panel
      title="Timeline"
      titleId="timeline-title"
      className="timeline-panel"
      actions={
        !form && (
          <Button
            variant="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setForm({})}
          >
            Log activity
          </Button>
        )
      }
    >
      {form && (
        <div className="timeline-panel__form">
          <h3 className="timeline-panel__form-title">
            {form.activity
              ? `Edit ${TYPE_NAMES[form.activity.type].toLowerCase()}`
              : "Log activity"}
          </h3>
          <ActivityForm
            key={form.activity?.id ?? "new"}
            activity={form.activity}
            defaults={defaults}
            contacts={contacts.data ?? []}
            deals={deals.data ?? []}
            onCancel={() => setForm(null)}
            onSubmit={async (input, version) => {
              await save.mutateAsync({ id: form.activity?.id, version, input });
              toast(form.activity ? "Activity saved" : "Activity logged");
              setForm(null);
            }}
          />
        </div>
      )}
      {activities.isPending ? (
        <p className="muted">Loading the timeline.</p>
      ) : activities.isError ? (
        <p className="form-error">{activities.error.message}</p>
      ) : activities.data.length === 0 ? (
        <EmptyState>No activity yet. Log a call, email or note.</EmptyState>
      ) : (
        <Timeline
          activities={activities.data}
          context={context}
          onEdit={(activity) => setForm({ activity })}
          onDelete={(activity) => setDeleting({ activity, open: true })}
          onToggleDone={(activity, done) =>
            setDone.mutate(
              { id: activity.id, done },
              { onError: (error) => toast(error.message, "error") },
            )
          }
        />
      )}
      {deleting && (
        <DeleteRecordDialog
          kind="activity"
          id={deleting.activity.id}
          name={`this ${TYPE_NAMES[deleting.activity.type].toLowerCase()}`}
          version={deleting.activity.version}
          open={deleting.open}
          onOpenChange={(open) => setDeleting((current) => current && { ...current, open })}
        />
      )}
    </Panel>
  );
}
