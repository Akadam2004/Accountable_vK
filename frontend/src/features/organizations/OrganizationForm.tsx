import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import * as fields from "../../lib/fields";
import { applyServerErrors } from "../../lib/formErrors";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { SaveConflict, useEdit } from "../../ui/SaveConflict";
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

type Editable = Pick<Organization, "id" | "version" | "name" | "website" | "industry" | "notes">;

type Props = {
  organization?: Editable;
  /** The industries already in use, offered as suggestions (spec 2.1d). */
  industries: string[];
  /** An edit sends the version it started from (spec 2.1h). */
  onSubmit: (input: OrganizationInput, version?: number) => Promise<unknown>;
  onCancel: () => void;
};

function startingValues(organization?: Editable): Values {
  return {
    name: organization?.name ?? "",
    website: organization?.website ?? "",
    industry: organization?.industry ?? "",
    notes: organization?.notes ?? "",
  };
}

export function OrganizationForm({ organization, industries, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, OrganizationInput>({
    resolver: zodResolver(schema),
    defaultValues: startingValues(organization),
  });
  const edit = useEdit(organization, "/organizations", (latest) => reset(startingValues(latest)));

  const submit = handleSubmit(async (input) => {
    edit.setProblem(null);
    try {
      await onSubmit(input, edit.version);
    } catch (error) {
      edit.setProblem(applyServerErrors(error, setError, FIELDS, "organization"));
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      <SaveConflict problem={edit.problem} onReload={edit.reload} />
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
        onSubmit={async (input, version) => {
          await save.mutateAsync({ id: organization?.id, version, input });
          toast("Organization saved");
          onOpenChange(false);
        }}
      />
    </SidePanel>
  );
}
