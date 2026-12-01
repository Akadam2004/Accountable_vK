import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { grace, graceDetail, harbor, northwind } from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { describeSavingAnEdit } from "../../test/savingAnEdit";
import { ContactForm, ContactFormPanel } from "./ContactForm";

function setup(props: Partial<Parameters<typeof ContactForm>[0]> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  renderWithProviders(
    <ContactForm
      organizations={[northwind, harbor]}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
      {...props}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
}

describe("ContactForm", () => {
  it("starts a new contact as a lead, at the organization it was added from", async () => {
    const { onSubmit, user } = setup({ defaults: { organization_id: northwind.id } });
    expect(screen.getByLabelText("Organization")).toHaveValue(String(northwind.id));
    await user.type(screen.getByLabelText(/^Name/), "Ada Park");
    await user.click(screen.getByRole("button", { name: "Save contact" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Ada Park", status: "lead", organization_id: northwind.id }),
      undefined, // A new contact has no version yet.
    );
  });

  it("starts an edit with what the contact has, and sends the version it started from", async () => {
    const { onSubmit, user } = setup({ contact: grace });
    expect(screen.getByLabelText(/^Name/)).toHaveValue("Grace Liu");
    await user.click(screen.getByRole("button", { name: "Save contact" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Grace Liu" }),
      grace.version,
    );
  });
});

describeSavingAnEdit({
  noun: "contact",
  path: "/contacts/7",
  version: grace.version,
  field: /^Phone/,
  theirs: "(415) 555-0199",
  latest: { ...graceDetail, phone: "(415) 555-0199", version: 2 },
  saveButton: "Save contact",
  routes: { "GET /organizations": [northwind, harbor] },
  render: () =>
    renderWithProviders(<ContactFormPanel open onOpenChange={vi.fn()} contact={grace} />),
});
