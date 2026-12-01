import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import * as fields from "../../lib/fields";
import { applyServerErrors } from "../../lib/formErrors";
import { STATUSES, STATUS_NAMES, type Status } from "../../lib/stages";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { SaveConflict, useEdit } from "../../ui/SaveConflict";
import { SidePanel } from "../../ui/SidePanel";
import { useToast } from "../../ui/Toaster";
import { useOrganizations } from "../organizations/api";
import { useSaveContact, type Contact, type ContactInput } from "./api";

const schema = z.object({
  name: fields.name,
  job_title: fields.optionalText,
  organization_id: fields.optionalId,
  email: fields.email,
  phone: fields.optionalText,
  status: z.enum(["lead", "qualified", "customer"]),
});

type Values = z.input<typeof schema>;
const FIELDS = ["name", "job_title", "organization_id", "email", "phone", "status"] as const;

type Editable = Pick<
  Contact,
  "id" | "version" | "name" | "job_title" | "organization_id" | "email" | "phone" | "status"
>;

type Props = {
  contact?: Editable;
  /** For a new contact, such as one added from an organization's page. */
  defaults?: { organization_id?: number | null; status?: Status };
  organizations: { id: number; name: string }[];
  /** An edit sends the version it started from (spec 2.1h). */
  onSubmit: (input: ContactInput, version?: number) => Promise<unknown>;
  onCancel: () => void;
};

/** An existing contact starts with what it has; a new one is a lead, unless defaults say. */
function startingValues(contact: Props["contact"], defaults: Props["defaults"] = {}): Values {
  if (contact) {
    return {
      name: contact.name,
      job_title: contact.job_title ?? "",
      organization_id: fields.idValue(contact.organization_id),
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      status: contact.status,
    };
  }
  return {
    name: "",
    job_title: "",
    organization_id: fields.idValue(defaults.organization_id),
    email: "",
    phone: "",
    status: defaults.status ?? "lead",
  };
}

export function ContactForm({ contact, defaults, organizations, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, ContactInput>({
    resolver: zodResolver(schema),
    defaultValues: startingValues(contact, defaults),
  });
  const edit = useEdit(contact, "/contacts", (latest) => reset(startingValues(latest)));

  const submit = handleSubmit(async (input) => {
    edit.setProblem(null);
    try {
      await onSubmit(input, edit.version);
    } catch (error) {
      edit.setProblem(applyServerErrors(error, setError, FIELDS, "contact"));
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      <SaveConflict problem={edit.problem} onReload={edit.reload} />
      <Field id="contact-name" label="Name" required error={errors.name?.message}>
        {(control) => (
          <input className="input" autoComplete="off" {...control} {...register("name")} />
        )}
      </Field>
      <Field id="contact-job-title" label="Job title" error={errors.job_title?.message}>
        {(control) => (
          <input className="input" autoComplete="off" {...control} {...register("job_title")} />
        )}
      </Field>
      <Field id="contact-organization" label="Organization" error={errors.organization_id?.message}>
        {(control) => (
          <select className="input" {...control} {...register("organization_id")}>
            <option value="">No organization</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="form__row">
        <Field id="contact-email" label="Email" error={errors.email?.message}>
          {(control) => (
            <input
              className="input"
              type="email"
              autoComplete="off"
              {...control}
              {...register("email")}
            />
          )}
        </Field>
        <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
          {(control) => (
            <input
              className="input"
              type="tel"
              autoComplete="off"
              {...control}
              {...register("phone")}
            />
          )}
        </Field>
      </div>
      <Field id="contact-status" label="Status" error={errors.status?.message}>
        {(control) => (
          <select className="input" {...control} {...register("status")}>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_NAMES[status]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="form__actions">
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Save contact
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

type PanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  defaults?: Props["defaults"];
};

export function ContactFormPanel({ open, onOpenChange, contact, defaults }: PanelProps) {
  const save = useSaveContact();
  const toast = useToast();
  const organizations = useOrganizations();
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "Add contact"}
    >
      <ContactForm
        contact={contact}
        defaults={defaults}
        organizations={organizations.data ?? []}
        onCancel={() => onOpenChange(false)}
        onSubmit={async (input, version) => {
          await save.mutateAsync({ id: contact?.id, version, input });
          toast("Contact saved");
          onOpenChange(false);
        }}
      />
    </SidePanel>
  );
}
