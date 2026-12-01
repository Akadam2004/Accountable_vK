import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import { renderWithProviders } from "../../test/render";
import { OrganizationForm } from "./OrganizationForm";
import { northwind, northwindDetail } from "../../test/records";
import { describeSavingAnEdit } from "../../test/savingAnEdit";
import { OrganizationFormPanel } from "./OrganizationForm";

function setup(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  renderWithProviders(
    <OrganizationForm
      industries={["Logistics", "Retail", "Wholesale"]}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
}

describe("OrganizationForm", () => {
  it("suggests the industries it was given", () => {
    setup();
    const industry = screen.getByLabelText("Industry");
    const list = document.getElementById(industry.getAttribute("list")!);
    const options = [...list!.querySelectorAll("option")].map((o) => o.getAttribute("value"));
    expect(options).toEqual(["Logistics", "Retail", "Wholesale"]);
  });

  it("shows a blank name's error under the field, linked to it", async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText(/^Name/), "   ");
    await user.click(screen.getByRole("button", { name: "Save organization" }));

    const name = screen.getByLabelText(/^Name/);
    const error = await screen.findByText("Name is required.");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Name is required.");
    expect(error.id).toBe(name.getAttribute("aria-describedby"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("marks the name as required", () => {
    setup();
    expect(screen.getByText("Required")).toBeInTheDocument();
  });

  it("sends empty fields as nothing", async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText(/^Name/), "  Northwind Ltd ");
    await user.click(screen.getByRole("button", { name: "Save organization" }));
    expect(onSubmit).toHaveBeenCalledWith(
      { name: "Northwind Ltd", website: null, industry: null, notes: null },
      undefined, // A new organization has no version yet.
    );
  });

  it("checks the website only when filled in", async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText(/^Name/), "Northwind Ltd");
    await user.type(screen.getByLabelText("Website"), "not a site");
    await user.click(screen.getByRole("button", { name: "Save organization" }));
    expect(await screen.findByText("Enter a website like company.com.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("puts the server's field errors under their fields", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(
        new ApiError(422, "Name is required.", [{ field: "name", message: "Name is required." }]),
      );
    const { user } = setup(onSubmit);
    await user.type(screen.getByLabelText(/^Name/), "Northwind Ltd");
    await user.click(screen.getByRole("button", { name: "Save organization" }));
    expect(screen.getByLabelText(/^Name/)).toHaveAccessibleDescription("Name is required.");
  });
});

describeSavingAnEdit({
  noun: "organization",
  path: "/organizations/1",
  version: northwind.version,
  field: /^Notes/,
  theirs: "Their notes",
  latest: { ...northwindDetail, notes: "Their notes", version: 3 },
  saveButton: "Save organization",
  render: () =>
    renderWithProviders(
      <OrganizationFormPanel
        open
        onOpenChange={vi.fn()}
        organization={northwind}
        industries={[]}
      />,
    ),
});
