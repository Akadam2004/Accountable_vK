import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../../test/render";
import type { Activity } from "./api";
import { Timeline } from "./Timeline";

const base: Omit<Activity, "id" | "type" | "description" | "occurred_at"> = {
  follow_up_date: null,
  done: false,
  contact_id: 7,
  contact_name: "Grace Liu",
  deal_id: 3,
  deal_name: "Warehouse rollout",
  organization_name: "Northwind Ltd",
  from_stage: null,
  to_stage: null,
  created_at: "2026-11-01T09:00:00",
  updated_at: "2026-11-01T09:00:00",
  created_by_name: "Alex Morgan",
  updated_by_name: "Alex Morgan",
  version: 1,
};

const ACTIVITIES: Activity[] = [
  { ...base, id: 1, type: "note", description: "Oldest note", occurred_at: "2026-11-01T09:00:00" },
  {
    ...base,
    id: 2,
    type: "stage_change",
    description: "Moved from New to Qualified",
    occurred_at: "2026-11-20T10:00:00",
    contact_id: null,
    contact_name: null,
    from_stage: "new",
    to_stage: "qualified",
    created_by_name: "Maya Collins",
  },
  {
    ...base,
    id: 3,
    type: "call",
    description: "Newest call",
    occurred_at: "2026-11-29T16:00:00",
    follow_up_date: "2026-11-27",
  },
  {
    ...base,
    id: 4,
    type: "email",
    description: "Upcoming email",
    occurred_at: "2026-11-10T09:00:00",
    follow_up_date: "2026-12-02",
  },
];

const noop = () => {};

function setup(context: "contact" | "deal" | "organization" = "contact") {
  renderWithProviders(
    <Timeline
      activities={ACTIVITIES}
      context={context}
      today="2026-11-30"
      onEdit={noop}
      onDelete={noop}
      onToggleDone={noop}
    />,
  );
  return screen.getAllByTestId("timeline-entry");
}

describe("Timeline", () => {
  it("shows who added each entry, stage changes included (spec R4)", () => {
    setup();
    const entries = screen.getAllByTestId("timeline-entry");
    const byDescription = (text: string) => entries.find((e) => e.textContent?.includes(text))!;
    expect(byDescription("Newest call")).toHaveTextContent("Alex Morgan");
    expect(byDescription("Moved from New to Qualified")).toHaveTextContent("Maya Collins");
  });

  it("lists entries newest first", () => {
    const entries = setup();
    expect(entries.map((e) => e.querySelector(".timeline__text")?.textContent)).toEqual([
      "Newest call",
      "Moved from New to Qualified",
      "Upcoming email",
      "Oldest note",
    ]);
  });

  it("gives a stage change no Edit or Delete", () => {
    const entries = setup();
    const stageChange = entries[1];
    expect(within(stageChange).queryByRole("button")).toBeNull();
    expect(within(entries[0]).getByRole("button", { name: /^Edit call/ })).toBeInTheDocument();
    expect(within(entries[0]).getByRole("button", { name: /^Delete call/ })).toBeInTheDocument();
  });

  it("shows an overdue follow-up date in the overdue style", () => {
    const entries = setup();
    const overdue = within(entries[0]).getByText(/Follow-up due/);
    expect(overdue).toHaveClass("late-text");
    expect(overdue).toHaveAttribute("data-overdue", "true");
    const upcoming = within(entries[2]).getByText(/Follow up in 2 days/);
    expect(upcoming).not.toHaveClass("late-text");
  });

  it("has a done checkbox for each follow-up", () => {
    setup();
    expect(screen.getByRole("checkbox", { name: "Mark done: Newest call" })).not.toBeChecked();
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  });

  it("links to the deal on a contact's timeline", () => {
    const entries = setup("contact");
    expect(within(entries[0]).getByRole("link", { name: "Warehouse rollout" })).toHaveAttribute(
      "href",
      "/deals/3",
    );
  });

  it("links to the contact on a deal's timeline", () => {
    const entries = setup("deal");
    expect(within(entries[0]).getByRole("link", { name: "Grace Liu" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    expect(within(entries[1]).queryByRole("link")).toBeNull();
  });

  it("links to the contact and the deal on an organization's timeline", () => {
    const entries = setup("organization");
    expect(within(entries[0]).getByRole("link", { name: "Grace Liu" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    expect(within(entries[0]).getByRole("link", { name: "Warehouse rollout" })).toHaveAttribute(
      "href",
      "/deals/3",
    );
    // A stage change is on the deal only.
    expect(
      within(entries[1])
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Warehouse rollout"]);
  });
});
