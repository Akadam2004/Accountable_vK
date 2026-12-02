import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import { fleet, grace, northwind, pinToday, renewal, rollout, sam } from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { DealsPage } from "./DealsPage";

let requests: Request[];

beforeEach(() => {
  pinToday();
  requests = stubApi({
    "GET /deals": [
      rollout,
      fleet,
      renewal,
      { ...rollout, id: 6, name: "No date yet", close_date: null },
    ],
    "GET /organizations": [northwind],
    "GET /contacts": [grace, sam],
    "PATCH /deals/3": (body) => ({ ...rollout, ...(body as object) }),
    "GET /deals/5/delete-impact": { activities_deleted: 1, stage_changes: 3, activities_kept: 2 },
    "DELETE /deals/5?version=1": undefined,
  });
});

async function setup(route = "/deals") {
  const user = userEvent.setup();
  renderWithProviders(<DealsPage />, { route });
  await screen.findByRole("table", { name: "Deals" });
  return user;
}

const rowOf = (name: string) => screen.getByRole("link", { name }).closest("tr")!;

describe("DealsPage", () => {
  it("has Export in the header row before Add (spec E1)", async () => {
    await setup();
    const buttons = within(screen.getByRole("banner")).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Export", "Add deal"]);
  });

  it("shows each deal's stage, value, probability and close date", async () => {
    await setup();
    const row = rowOf("Warehouse rollout");
    expect(within(row).getByText("Proposal")).toBeVisible();
    expect(within(row).getByText("$48,500")).toBeVisible();
    expect(within(row).getByText("50%")).toBeVisible();
    expect(within(row).getByText("15 Dec 2026")).toBeVisible();
    expect(within(rowOf("No date yet")).getByText("No date")).toBeVisible();
  });

  it("marks a late deal, and leaves what's missing as None", async () => {
    await setup();
    const row = rowOf("Fleet tracking");
    expect(within(row).getByText("Late")).toBeVisible();
    expect(within(row).getByText("20 Nov 2026")).toHaveClass("late-text");
    expect(within(row).getByText("None")).toBeVisible();
    expect(within(rowOf("Annual renewal")).queryByText("Late")).toBeNull();
  });

  it("sorts by stage, in the pipeline's order", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Stage" }));
    expect(screen.getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Warehouse rollout",
      "No date yet",
      "Fleet tracking",
      "Annual renewal",
    ]);
  });

  it("searches by stage name", async () => {
    const user = await setup();
    await user.type(screen.getByRole("searchbox", { name: "Search deals" }), "won");
    expect(screen.getAllByRole("link").map((l) => l.textContent)).toEqual(["Annual renewal"]);
  });

  it("edits a deal", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Edit Warehouse rollout" }));
    const panel = screen.getByRole("dialog", { name: "Edit deal" });
    expect(within(panel).getByLabelText(/Value/)).toHaveValue("48500");
    expect(within(panel).getByLabelText("Expected close")).toHaveValue("2026-12-15");
    await user.selectOptions(within(panel).getByLabelText(/Stage/), "Negotiation");
    expect(within(panel).getByLabelText("Probability")).toHaveValue("75");
    await user.click(within(panel).getByRole("button", { name: "Save deal" }));
    expect(await screen.findByText("Deal saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      method: "PATCH",
      path: "/deals/3",
      body: { stage: "negotiation", probability: 75, contact_id: 7, organization_id: 1 },
    });
  });

  it("says what a delete removes and keeps", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Delete Fleet tracking" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Fleet tracking?" });
    expect(
      await within(dialog).findByText(
        "Its 1 activity and 3 stage changes will be deleted. 2 activities also linked to a contact will be kept, with the contact.",
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(changes(requests)).toEqual([]);
  });

  it("says when there are no deals, or they can't be loaded", async () => {
    stubApi({ "GET /deals": [] });
    const { unmount } = renderWithProviders(<DealsPage />);
    expect(await screen.findByText("No deals yet.")).toBeVisible();
    unmount();

    stubApi({ "GET /deals": new Reply(400, { detail: "Couldn't load deals." }) });
    renderWithProviders(<DealsPage />);
    expect(await screen.findByText("Couldn't load deals.")).toBeVisible();
  });
});
