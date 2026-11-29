import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { toISODateTime } from "../../lib/dates";
import * as fields from "../../lib/fields";
import { applyServerErrors } from "../../lib/formErrors";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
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
const FIELDS = ["type", "description", "occurred_at", "follow_up_date", "contact_id", "deal_id"] as const;

const TYPES: { value: ActivityType; label: string }[] = [
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "note", label: "Note" },
];

type Props = {
  activity?: Activity;
  /** The links a new activity starts with: the contact, or the deal and its main contact. */
  defaults?: { contact_id?: number | null; deal_id?: number | null };
  contacts: { id: number; name: string }[];
  deals: { id: number; name: string }[];
  onSubmit: (input: ActivityInput) => Promise<unknown>;
  onCancel: () => void;
};

const idValue = (id: number | null | undefined) => (id === null || id === undefined ? "" : String(id));

export function ActivityForm({ activity, defaults, contacts, deals, onSubmit, onCancel }: Props) {
  const typeLabelId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, ActivityInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: activity && activity.type !== "stage_change" ? activity.type : "call",
      description: activity?.description ?? "",
      occurred_at: activity ? activity.occurred_at.slice(0, 16) : toISODateTime(new Date()),
      follow_up_date: activity?.follow_up_date ?? "",
      contact_id: idValue(activity ? activity.contact_id : defaults?.contact_id),
      deal_id: idValue(activity ? activity.deal_id : defaults?.deal_id),
    },
  });

  const submit = handleSubmit(async (input) => {
    setFormError(null);
    try {
      await onSubmit(input);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <form className="form activity-form" onSubmit={submit} noValidate aria-label={activity ? "Edit activity" : "Log activity"}>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <div className="field">
        <span className="field__label" id={typeLabelId}>
          Type
        </span>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <SegmentedControl labelledBy={typeLabelId} value={field.value} options={TYPES} onChange={field.onChange} />
          )}
        />
      </div>
      <Field id="activity-description" label="Description" required error={errors.description?.message}>
        {(props) => <textarea className="input" rows={3} {...props} {...register("description")} />}
      </Field>
      <div className="form__row">
        <Field id="activity-date" label="Date" required error={errors.occurred_at?.message}>
          {(props) => <input className="input" type="datetime-local" {...props} {...register("occurred_at")} />}
        </Field>
        <Field id="activity-follow-up" label="Follow-up date" error={errors.follow_up_date?.message}>
          {(props) => <input className="input" type="date" {...props} {...register("follow_up_date")} />}
        </Field>
      </div>
      <div className="form__row">
        <Field id="activity-contact" label="Contact" error={errors.contact_id?.message}>
          {(props) => (
            <select className="input" {...props} {...register("contact_id")}>
              <option value="">No contact</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field id="activity-deal" label="Deal" error={errors.deal_id?.message}>
          {(props) => (
            <select className="input" {...props} {...register("deal_id")}>
              <option value="">No deal</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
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
