import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import { DealForm } from "./DealForm";
import { grace, northwind, rollout, rolloutDetail } from "../../test/records";
import { describeSavingAnEdit } from "../../test/savingAnEdit";
import { DealFormPanel } from "./DealForm";

const ORGANIZATIONS = [
  { id: 1, name: "Northwind Ltd" },
  { id: 2, name: "Kestrel Energy" },
];
const CONTACTS = [
  { id: 10, name: "Arjun Mehta", organization_id: 2 },
  { id: 11, name: "Peter Lang", organization_id: 1 },
  { id: 12, name: "Elena Vasquez", organization_id: null },
  { id: 13, name: "Grace Liu", organization_id: 1 },
];

function setup(props: Partial<Parameters<typeof DealForm>[0]> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  renderWithProviders(
    <DealForm
      organizations={ORGANIZATIONS}
      contacts={CONTACTS}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
      {...props}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
}

describe("DealForm", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 30, 10, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("fills in 75% when Negotiation is picked", async () => {
    const { user } = setup();
    expect(screen.getByLabelText("Probability")).toHaveValue("10");
    await user.selectOptions(screen.getByLabelText(/^Stage/), "Negotiation");
    expect(screen.getByLabelText("Probability")).toHaveValue("75");
  });

  it("keeps a probability typed over the stage's", async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText(/^Name/), "Route planning");
    await user.selectOptions(screen.getByLabelText(/^Stage/), "Negotiation");
    await user.clear(screen.getByLabelText("Probability"));
    await user.type(screen.getByLabelText("Probability"), "60");
    await user.type(screen.getByLabelText(/^Value/), "55000");
    await user.click(screen.getByRole("button", { name: "Save deal" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Route planning",
        stage: "negotiation",
        probability: 60,
        value: 55000,
      }),
      undefined, // A new deal has no version yet.
    );
  });

  it("fills in today when Won is picked and relabels the date", async () => {
    const { user } = setup();
    expect(screen.getByLabelText("Expected close")).toHaveValue("");
    await user.selectOptions(screen.getByLabelText(/^Stage/), "Won");
    expect(screen.getByLabelText("Closed on")).toHaveValue("2026-11-30");
    expect(screen.getByLabelText("Probability")).toHaveValue("100");

    await user.selectOptions(screen.getByLabelText(/^Stage/), "Proposal");
    expect(screen.getByLabelText("Expected close")).toBeInTheDocument();
    expect(screen.queryByLabelText("Closed on")).not.toBeInTheDocument();
  });

  it("labels a won deal's date Closed on", () => {
    setup({
      deal: {
        id: 3,
        version: 1,
        name: "Pilot",
        stage: "won",
        value: 29000,
        probability: 100,
        close_date: "2026-09-10",
        organization_id: 1,
        contact_id: 13,
      },
    });
    expect(screen.getByLabelText("Closed on")).toHaveValue("2026-09-10");
  });

  it("lists the deal's organization's contacts first", async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByLabelText("Organization"), "Northwind Ltd");
    const picker = screen.getByLabelText("Main contact");
    const groups = within(picker).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("label"))).toEqual(["Northwind Ltd", "Everyone else"]);
    expect(
      within(groups[0])
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Grace Liu", "Peter Lang"]);
    expect(
      within(groups[1])
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Arjun Mehta", "Elena Vasquez"]);
  });

  it("lists everyone in one list when there's no organization", () => {
    setup();
    const picker = screen.getByLabelText("Main contact");
    expect(within(picker).queryAllByRole("group")).toHaveLength(0);
    expect(within(picker).getAllByRole("option")).toHaveLength(5);
  });

  it("shows errors under their fields, linked to them", async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText(/^Value/), "-5");
    await user.clear(screen.getByLabelText("Probability"));
    await user.type(screen.getByLabelText("Probability"), "101");
    await user.click(screen.getByRole("button", { name: "Save deal" }));

    expect(screen.getByLabelText(/^Name/)).toHaveAccessibleDescription("Name is required.");
    expect(screen.getByLabelText(/^Value/)).toHaveAccessibleDescription(
      "Enter a whole number of dollars, 0 or more.",
    );
    expect(screen.getByLabelText("Probability")).toHaveAccessibleDescription(
      "Enter a whole number from 0 to 100.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("won't save a won deal closed after today, but lets an open deal expect to close later", async () => {
    const { onSubmit, user } = setup({
      deal: {
        id: 3,
        version: 1,
        name: "Pilot",
        stage: "proposal",
        value: 29000,
        probability: 50,
        close_date: "2026-12-15",
        organization_id: null,
        contact_id: null,
      },
    });
    await user.selectOptions(screen.getByLabelText(/^Stage/), "Won");
    const date = screen.getByLabelText("Closed on");
    await user.clear(date);
    await user.type(date, "2026-12-01");
    await user.click(screen.getByRole("button", { name: "Save deal" }));
    expect(screen.getByLabelText("Closed on")).toHaveAccessibleDescription(
      "A won or lost deal can't close after today.",
    );
    expect(onSubmit).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByLabelText(/^Stage/), "Negotiation");
    await user.click(screen.getByRole("button", { name: "Save deal" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ stage: "negotiation", close_date: "2026-12-01" }),
      1, // The version the edit started from (spec 2.1h).
    );
  });

  it("won't save a won deal with its date cleared", async () => {
    const { onSubmit, user } = setup({
      deal: {
        id: 3,
        version: 1,
        name: "Pilot",
        stage: "won",
        value: 29000,
        probability: 100,
        close_date: "2026-09-10",
        organization_id: null,
        contact_id: null,
      },
    });
    await user.clear(screen.getByLabelText("Closed on"));
    await user.click(screen.getByRole("button", { name: "Save deal" }));
    expect(screen.getByLabelText("Closed on")).toHaveAccessibleDescription(
      "A won or lost deal needs the day it closed.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the date error on the first save, even with the name empty too", async () => {
    const { onSubmit, user } = setup({ defaults: { stage: "lost" } });
    await user.type(screen.getByLabelText(/^Value/), "5000");
    const date = screen.getByLabelText("Closed on");
    await user.clear(date);
    await user.type(date, "2026-12-01");
    await user.click(screen.getByRole("button", { name: "Save deal" }));
    expect(screen.getByLabelText(/^Name/)).toHaveAccessibleDescription("Name is required.");
    expect(screen.getByLabelText("Closed on")).toHaveAccessibleDescription(
      "A won or lost deal can't close after today.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("starts at the stage it was given, with its probability", () => {
    setup({ defaults: { stage: "qualified" } });
    expect(screen.getByLabelText(/^Stage/)).toHaveValue("qualified");
    expect(screen.getByLabelText("Probability")).toHaveValue("25");
  });
});

describeSavingAnEdit({
  noun: "deal",
  path: "/deals/3",
  version: rollout.version,
  field: /^Name/,
  theirs: "Their rollout",
  latest: { ...rolloutDetail, name: "Their rollout", version: 2 },
  saveButton: "Save deal",
  routes: { "GET /organizations": [northwind], "GET /contacts": [grace] },
  render: () => renderWithProviders(<DealFormPanel open onOpenChange={vi.fn()} deal={rollout} />),
});
