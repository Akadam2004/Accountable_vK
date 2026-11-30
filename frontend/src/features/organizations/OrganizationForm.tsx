import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import * as fields from "../../lib/fields";
import { applyServerErrors } from "../../lib/formErrors";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { SidePanel } from "../../ui/SidePanel";
import { useToast } from "../../ui/Toaster";
import { useSaveOrganization, type Organization, type OrganizationInput } from "./api";

const schema = z.object({
  name: fields.name,
  website: fields.website,
  industry: fields.optionalText,
  notes: fields.optionalText,
});

type Values = z.input<typeof schema>;
const FIELDS = ["name", "website", "industry", "notes"] as const;

type Props = {
  organization?: Pick<Organization, "name" | "website" | "industry" | "notes">;
  /** The industries already in use, offered as suggestions (spec 2.1d). */
  industries: string[];
  onSubmit: (input: OrganizationInput) => Promise<unknown>;
  onCancel: () => void;
};

export function OrganizationForm({ organization, industries, onSubmit, onCancel }: Props) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, OrganizationInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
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
    <form className="form" onSubmit={submit} noValidate>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <Field id="organization-name" label="Name" required error={errors.name?.message}>
        {(control) => (
          <input className="input" autoComplete="off" {...control} {...register("name")} />
        )}
      </Field>
      <Field id="organization-industry" label="Industry" error={errors.industry?.message}>
        {(control) => (
          <>
            <input
              className="input"
              list="organization-industries"
              autoComplete="off"
              {...control}
              {...register("industry")}
            />
            <datalist id="organization-industries">
              {industries.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field id="organization-website" label="Website" error={errors.website?.message}>
        {(control) => (
          <input
            className="input"
            inputMode="url"
            placeholder="company.com"
            {...control}
            {...register("website")}
          />
        )}
      </Field>
      <Field id="organization-notes" label="Notes" error={errors.notes?.message}>
        {(control) => <textarea className="input" rows={4} {...control} {...register("notes")} />}
      </Field>
      <div className="form__actions">
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Save organization
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

type PanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  industries: string[];
};

/** The organization form in its side panel, saving and toasting. */
export function OrganizationFormPanel({
  open,
  onOpenChange,
  organization,
  industries,
}: PanelProps) {
  const save = useSaveOrganization();
  const toast = useToast();
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "Add organization"}
    >
      <OrganizationForm
        organization={organization}
        industries={industries}
        onCancel={() => onOpenChange(false)}
        onSubmit={async (input) => {
          await save.mutateAsync({ id: organization?.id, input });
          toast("Organization saved");
          onOpenChange(false);
        }}
      />
    </SidePanel>
  );
}
