import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { todayISO } from "../../lib/dates";
import * as fields from "../../lib/fields";
import { applyServerErrors } from "../../lib/formErrors";
import { DEFAULT_PROBABILITY, isClosed, STAGE_NAMES, STAGES, type Stage } from "../../lib/stages";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { SaveConflict, useEdit } from "../../ui/SaveConflict";
import { SidePanel } from "../../ui/SidePanel";
import { useToast } from "../../ui/Toaster";
import { useContacts } from "../contacts/api";
import { useOrganizations } from "../organizations/api";
import { useSaveDeal, type Deal, type DealInput } from "./api";

const schema = z
  .object({
    name: fields.name,
    stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
    value: fields.dollars,
    probability: fields.percent,
    close_date: fields.optionalDate,
    organization_id: fields.optionalId,
    contact_id: fields.optionalId,
  })
  // "Closed on" is the day it closed, so it's needed and not after today (spec 2.1g).
  // ISO dates compare as text.
  .refine((v) => !(isClosed(v.stage) && !v.close_date), {
    message: fields.MESSAGES.closedNeedsDate,
    path: ["close_date"],
  })
  .refine((v) => !(isClosed(v.stage) && v.close_date !== null && v.close_date > todayISO()), {
    message: fields.MESSAGES.closedAfterToday,
    path: ["close_date"],
  });

type Values = z.input<typeof schema>;
const FIELDS = [
  "name",
  "stage",
  "value",
  "probability",
  "close_date",
  "organization_id",
  "contact_id",
] as const;

/** "Expected close" while a deal is open, "Closed on" once it's won or lost (C7). */
export function closeDateLabel(stage: Stage): string {
  return isClosed(stage) ? "Closed on" : "Expected close";
}

type PickerContact = { id: number; name: string; organization_id: number | null };

type Editable = Pick<
  Deal,
  | "id"
  | "version"
  | "name"
  | "stage"
  | "value"
  | "probability"
  | "close_date"
  | "organization_id"
  | "contact_id"
>;

type Props = {
  deal?: Editable;
  /** For a new deal: the stage from a pipeline column, the organization from its page. */
  defaults?: { stage?: Stage; organization_id?: number | null; contact_id?: number | null };
  organizations: { id: number; name: string }[];
  contacts: PickerContact[];
  /** An edit sends the version it started from (spec 2.1h). */
  onSubmit: (input: DealInput, version?: number) => Promise<unknown>;
  onCancel: () => void;
};

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** Won or Lost starts on today, as the day it closed; an open deal starts with no date. */
const startingCloseDate = (stage: Stage) => (isClosed(stage) ? todayISO() : "");

/** An existing deal starts with what it has; a new one at its stage's usual probability. */
function startingValues(deal: Props["deal"], defaults: Props["defaults"] = {}): Values {
  if (deal) {
    return {
      name: deal.name,
      stage: deal.stage,
      value: String(deal.value),
      probability: String(deal.probability),
      close_date: deal.close_date ?? startingCloseDate(deal.stage),
      organization_id: fields.idValue(deal.organization_id),
      contact_id: fields.idValue(deal.contact_id),
    };
  }
  const stage = defaults.stage ?? "new";
  return {
    name: "",
    stage,
    value: "",
    probability: String(DEFAULT_PROBABILITY[stage]),
    close_date: startingCloseDate(stage),
    organization_id: fields.idValue(defaults.organization_id),
    contact_id: fields.idValue(defaults.contact_id),
  };
}

export function DealForm({ deal, defaults, organizations, contacts, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, DealInput>({
    resolver: zodResolver(schema),
    defaultValues: startingValues(deal, defaults),
  });
  const edit = useEdit(deal, "/deals", (latest) => reset(startingValues(latest)));

  const stage = watch("stage") as Stage;
  const organizationId = watch("organization_id");
  const organizationName = organizations.find((o) => String(o.id) === organizationId)?.name;
  const theirs = organizationId
    ? contacts.filter((c) => String(c.organization_id) === organizationId).sort(byName)
    : [];
  const everyoneElse = contacts.filter((c) => !theirs.includes(c)).sort(byName);

  const submit = handleSubmit(async (input) => {
    edit.setProblem(null);
    try {
      await onSubmit(input, edit.version);
    } catch (error) {
      edit.setProblem(applyServerErrors(error, setError, FIELDS, "deal"));
    }
  });

  const option = (c: PickerContact) => (
    <option key={c.id} value={c.id}>
      {c.name}
    </option>
  );

  return (
    <form className="form" onSubmit={submit} noValidate>
      <SaveConflict problem={edit.problem} onReload={edit.reload} />
      <Field id="deal-name" label="Name" required error={errors.name?.message}>
        {(control) => (
          <input className="input" autoComplete="off" {...control} {...register("name")} />
        )}
      </Field>
      <div className="form__row">
        <Field id="deal-stage" label="Stage" required error={errors.stage?.message}>
          {(control) => (
            <select
              className="input"
              {...control}
              {...register("stage", {
                // Picking a stage fills in its usual probability, and today for Won or Lost.
                // Both can be typed over before saving (C6, 2.2.2).
                onChange: (event) => {
                  const picked = event.target.value as Stage;
                  setValue("probability", String(DEFAULT_PROBABILITY[picked]), {
                    shouldValidate: true,
                  });
                  if (isClosed(picked))
                    setValue("close_date", todayISO(), { shouldValidate: true });
                },
              })}
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_NAMES[s]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field id="deal-value" label="Value" required error={errors.value?.message}>
          {(control) => (
            <div className="input-affix input-affix--start">
              <span className="input-affix__text input-affix__text--start" aria-hidden="true">
                $
              </span>
              <input
                className="input"
                inputMode="numeric"
                autoComplete="off"
                {...control}
                {...register("value")}
              />
            </div>
          )}
        </Field>
      </div>
      <div className="form__row">
        <Field id="deal-probability" label="Probability" error={errors.probability?.message}>
          {(control) => (
            <div className="input-affix input-affix--end">
              <input
                className="input"
                inputMode="numeric"
                autoComplete="off"
                {...control}
                {...register("probability")}
              />
              <span className="input-affix__text input-affix__text--end" aria-hidden="true">
                %
              </span>
            </div>
          )}
        </Field>
        <Field
          id="deal-close-date"
          label={closeDateLabel(stage)}
          error={errors.close_date?.message}
        >
          {(control) => (
            <input className="input" type="date" {...control} {...register("close_date")} />
          )}
        </Field>
      </div>
      <Field id="deal-organization" label="Organization" error={errors.organization_id?.message}>
        {(control) => (
          <select className="input" {...control} {...register("organization_id")}>
            <option value="">No organization</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field id="deal-contact" label="Main contact" error={errors.contact_id?.message}>
        {(control) => (
          <select className="input" {...control} {...register("contact_id")}>
            <option value="">No main contact</option>
            {theirs.length > 0 ? (
              <>
                <optgroup label={organizationName}>{theirs.map(option)}</optgroup>
                <optgroup label="Everyone else">{everyoneElse.map(option)}</optgroup>
              </>
            ) : (
              everyoneElse.map(option)
            )}
          </select>
        )}
      </Field>
      <div className="form__actions">
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Save deal
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

type PanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  defaults?: Props["defaults"];
};

export function DealFormPanel({ open, onOpenChange, deal, defaults }: PanelProps) {
  const save = useSaveDeal();
  const toast = useToast();
  const organizations = useOrganizations();
  const contacts = useContacts();
  return (
    <SidePanel open={open} onOpenChange={onOpenChange} title={deal ? "Edit deal" : "Add deal"}>
      <DealForm
        deal={deal}
        defaults={defaults}
        organizations={organizations.data ?? []}
        contacts={contacts.data ?? []}
        onCancel={() => onOpenChange(false)}
        onSubmit={async (input, version) => {
          await save.mutateAsync({ id: deal?.id, version, input });
          toast("Deal saved");
          onOpenChange(false);
        }}
      />
    </SidePanel>
  );
}
