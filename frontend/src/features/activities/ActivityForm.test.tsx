import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import { ActivityForm, NEEDS_A_LINK } from "./ActivityForm";
import { patch } from "../../lib/api";
import { call } from "../../test/records";
import { describeSavingAnEdit } from "../../test/savingAnEdit";

const CONTACTS = [
  { id: 7, name: "Grace Liu", organization_id: 1 },
  { id: 8, name: "Peter Lang", organization_id: 2 },
];
const DEALS = [
  { id: 3, name: "Warehouse rollout", organization_id: 1 },
  { id: 4, name: "Harbor renewal", organization_id: 2 },
];

function setup(
  defaults: { contact_id?: number | null; deal_id?: number | null },
  organization?: { id: number; name: string },
) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  renderWithProviders(
    <ActivityForm
      defaults={defaults}
      organization={organization}
      contacts={CONTACTS}
      deals={DEALS}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
}

describe("ActivityForm", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 30, 14, 5));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with the links it was given", () => {
    setup({ deal_id: 3, contact_id: 7 });
    expect(screen.getByLabelText("Contact")).toHaveValue("7");
    expect(screen.getByLabelText("Deal")).toHaveValue("3");
  });

  it("lists the organization's own contacts and deals first on its page (spec 2.1i)", () => {
    setup({}, { id: 1, name: "Northwind Ltd" });
    for (const [label, ours, others] of [
      ["Contact", "Grace Liu", "Peter Lang"],
      ["Deal", "Warehouse rollout", "Harbor renewal"],
    ]) {
      const picker = screen.getByLabelText(label);
      const groups = within(picker).getAllByRole("group");
      expect(groups.map((g) => g.getAttribute("label"))).toEqual([
        "Northwind Ltd",
        "Everyone else",
      ]);
      expect(within(groups[0]).getByRole("option")).toHaveTextContent(ours);
      expect(within(groups[1]).getByRole("option")).toHaveTextContent(others);
      expect(picker).toHaveValue("");
    }
  });

  it("lists everyone in one list when no organization is given", () => {
    setup({});
    expect(within(screen.getByLabelText("Contact")).queryAllByRole("group")).toHaveLength(0);
  });

  it("starts an organization's form with no link, and asks for one on save", async () => {
    const { onSubmit, user } = setup({}, { id: 1, name: "Northwind Ltd" });
    await user.type(screen.getByLabelText(/^Description/), "Called.");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(screen.getByLabelText("Contact")).toHaveAccessibleDescription(NEEDS_A_LINK);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the error when both links are cleared", async () => {
    const { onSubmit, user } = setup({ contact_id: 7 });
    await user.type(screen.getByLabelText(/^Description/), "Called Grace.");
    await user.selectOptions(screen.getByLabelText("Contact"), "No contact");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(screen.getByLabelText("Contact")).toHaveAccessibleDescription(NEEDS_A_LINK);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the link error on the first save, even with the description empty too", async () => {
    const { onSubmit, user } = setup({ contact_id: 7 });
    await user.selectOptions(screen.getByLabelText("Contact"), "No contact");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(screen.getByLabelText(/^Description/)).toHaveAccessibleDescription(
      "Description is required.",
    );
    expect(screen.getByLabelText("Contact")).toHaveAccessibleDescription(NEEDS_A_LINK);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("defaults the date to now", () => {
    setup({ contact_id: 7 });
    expect(screen.getByLabelText(/^Date/)).toHaveValue("2026-11-30T14:05");
  });

  it("logs a call with a follow-up", async () => {
    const { onSubmit, user } = setup({ contact_id: 7 });
    expect(screen.getByRole("radio", { name: "Call" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("radio", { name: "Email" }));
    await user.type(screen.getByLabelText(/^Description/), "Sent the plan.");
    await user.type(screen.getByLabelText("Follow-up date"), "2026-12-04");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(onSubmit).toHaveBeenCalledWith(
      {
        type: "email",
        description: "Sent the plan.",
        occurred_at: "2026-11-30T14:05",
        follow_up_date: "2026-12-04",
        contact_id: 7,
        deal_id: null,
      },
      undefined, // A new activity has no version yet.
    );
  });
});

describeSavingAnEdit({
  noun: "activity",
  path: "/activities/11",
  version: call.version,
  field: /^Description/,
  theirs: "Their notes",
  latest: { ...call, description: "Their notes", version: 2 },
  saveButton: "Save activity",
  // As the timeline saves an edit.
  render: () =>
    renderWithProviders(
      <ActivityForm
        activity={call}
        contacts={[{ id: 7, name: "Grace Liu" }]}
        deals={[{ id: 3, name: "Warehouse rollout" }]}
        onSubmit={(input, version) => patch(`/activities/${call.id}`, { ...input, version })}
        onCancel={vi.fn()}
      />,
    ),
});
