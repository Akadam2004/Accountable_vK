import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { nowISO } from "../../lib/dates";
import * as fields from "../../lib/fields";
import { applyServerErrors } from "../../lib/formErrors";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { SaveConflict, useEdit } from "../../ui/SaveConflict";
import { SegmentedControl } from "../../ui/SegmentedControl";
import type { Activity, ActivityInput, ActivityType } from "./api";

export const NEEDS_A_LINK = "Link the activity to a contact, a deal or both.";

const schema = z
  .object({
    type: z.enum(["note", "call", "email"]),
    description: fields.description,
    occurred_at: z.string().min(1, fields.MESSAGES.dateRequired),
    follow_up_date: fields.optionalDate,
    contact_id: fields.optionalId,
    deal_id: fields.optionalId,
  })
  // One link must remain (spec 2.1f).
  .refine((values) => values.contact_id !== null || values.deal_id !== null, {
    message: NEEDS_A_LINK,
    path: ["contact_id"],
  });

type Values = z.input<typeof schema>;
const FIELDS = [
  "type",
  "description",
  "occurred_at",
  "follow_up_date",
  "contact_id",
  "deal_id",
] as const;

const TYPES: { value: ActivityType; label: string }[] = [
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "note", label: "Note" },
];

type Linkable = { id: number; name: string; organization_id?: number | null };

const byName = (a: Linkable, b: Linkable) => a.name.localeCompare(b.name);

/** The options of a picker: this organization's own under its name, then "Everyone else", as
the deal form's contact picker does (spec C10), or just the list with no organization. */
function LinkOptions({
  items,
  organization,
}: {
  items: Linkable[];
  organization: Props["organization"];
}) {
  const option = (item: Linkable) => (
    <option key={item.id} value={item.id}>
      {item.name}
    </option>
  );
  const theirs = items.filter((item) => item.organization_id === organization?.id).sort(byName);
  if (!organization || theirs.length === 0) return items.map(option);
  const everyoneElse = items.filter((item) => !theirs.includes(item)).sort(byName);
  return (
    <>
      <optgroup label={organization.name}>{theirs.map(option)}</optgroup>
      <optgroup label="Everyone else">{everyoneElse.map(option)}</optgroup>
    </>
  );
}

type Props = {
  activity?: Activity;
  /** The links a new activity starts with: the contact, or the deal and its main contact. */
  defaults?: { contact_id?: number | null; deal_id?: number | null };
  /** On an organization's page, its own contacts and deals are listed first (spec 2.1i). */
  organization?: { id: number; name: string };
  contacts: Linkable[];
  deals: Linkable[];
  /** An edit sends the version it started from (spec 2.1h). */
  onSubmit: (input: ActivityInput, version?: number) => Promise<unknown>;
  onCancel: () => void;
};

/** An existing activity starts with what it has; a new one is a call, now on the team's clock
(spec C23), with its links. */
function startingValues(activity: Props["activity"], defaults: Props["defaults"] = {}): Values {
  if (activity) {
    return {
      // Stage changes can't be edited, so this only narrows the type.
      type: activity.type === "stage_change" ? "call" : activity.type,
      description: activity.description,
      occurred_at: activity.occurred_at.slice(0, 16),
      follow_up_date: activity.follow_up_date ?? "",
      contact_id: fields.idValue(activity.contact_id),
      deal_id: fields.idValue(activity.deal_id),
    };
  }
  return {
    type: "call",
    description: "",
    occurred_at: nowISO(),
    follow_up_date: "",
    contact_id: fields.idValue(defaults.contact_id),
    deal_id: fields.idValue(defaults.deal_id),
  };
}

export function ActivityForm({
  activity,
  defaults,
  organization,
  contacts,
  deals,
  onSubmit,
  onCancel,
}: Props) {
  const typeLabelId = useId();
  const {
    control,
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, ActivityInput>({
    resolver: zodResolver(schema),
    defaultValues: startingValues(activity, defaults),
  });
  const edit = useEdit(activity, "/activities", (latest) => reset(startingValues(latest)));

  const submit = handleSubmit(async (input) => {
    edit.setProblem(null);
    try {
      await onSubmit(input, edit.version);
    } catch (error) {
      edit.setProblem(applyServerErrors(error, setError, FIELDS, "activity"));
    }
  });

  return (
    <form
      className="form activity-form"
      onSubmit={submit}
      noValidate
      aria-label={activity ? "Edit activity" : "Log activity"}
    >
      <SaveConflict problem={edit.problem} onReload={edit.reload} />
      <div className="field">
        <span className="field__label" id={typeLabelId}>
          Type
        </span>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <SegmentedControl
              labelledBy={typeLabelId}
              value={field.value}
              options={TYPES}
              onChange={field.onChange}
            />
          )}
        />
      </div>
      <Field
        id="activity-description"
        label="Description"
        required
        error={errors.description?.message}
      >
        {(props) => <textarea className="input" rows={3} {...props} {...register("description")} />}
      </Field>
      <div className="form__row">
        <Field id="activity-date" label="Date" required error={errors.occurred_at?.message}>
          {(props) => (
            <input
              className="input"
              type="datetime-local"
              {...props}
              {...register("occurred_at")}
            />
          )}
        </Field>
        <Field
          id="activity-follow-up"
          label="Follow-up date"
          error={errors.follow_up_date?.message}
        >
          {(props) => (
            <input className="input" type="date" {...props} {...register("follow_up_date")} />
          )}
        </Field>
      </div>
      <div className="form__row">
        <Field id="activity-contact" label="Contact" error={errors.contact_id?.message}>
          {(props) => (
            <select className="input" {...props} {...register("contact_id")}>
              <option value="">No contact</option>
              <LinkOptions items={contacts} organization={organization} />
            </select>
          )}
        </Field>
        <Field id="activity-deal" label="Deal" error={errors.deal_id?.message}>
          {(props) => (
            <select className="input" {...props} {...register("deal_id")}>
              <option value="">No deal</option>
              <LinkOptions items={deals} organization={organization} />
            </select>
          )}
        </Field>
      </div>
      <div className="form__actions">
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {activity ? "Save activity" : "Log activity"}
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
