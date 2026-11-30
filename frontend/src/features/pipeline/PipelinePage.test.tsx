import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import { fleet, grace, northwind, pinToday, renewal, rollout } from "../../test/records";
import { renderWithProviders } from "../../test/render";
import type { Deal } from "../deals/api";
import { PipelinePage } from "./PipelinePage";

let requests: Request[];

/** Twelve won deals, two more than a column shows before "Show all". */
const wonDeals: Deal[] = Array.from({ length: 12 }, (_, i) => ({
  ...renewal,
  id: 100 + i,
  name: `Won deal ${i + 1}`,
  position: i,
  organization_id: i === 0 ? null : renewal.organization_id,
  organization_name: i === 0 ? null : renewal.organization_name,
}));

function openPipeline(deals: Deal[] = [rollout, fleet, ...wonDeals]) {
  requests = stubApi({
    "GET /deals": deals,
    "GET /organizations": [northwind],
    "GET /contacts": [grace],
    "POST /deals": (body) => ({ ...rollout, id: 60, ...(body as object) }),
  });
  renderWithProviders(
    <Routes>
      <Route path="/pipeline" element={<PipelinePage />} />
      <Route path="/deals/:id" element={<h1>A deal</h1>} />
    </Routes>,
    { route: "/pipeline" },
  );
  return userEvent.setup();
}

const column = (stage: string) => screen.getByTestId(`column-${stage}`);
const cardNames = (stage: string) =>
  within(column(stage))
    .queryAllByTestId("deal-card")
    .map((card) => card.querySelector("h3, .closed-row__name")?.textContent);

beforeEach(() => pinToday());

describe("PipelinePage", () => {
  it("sums up the open pipeline, with the late deals", async () => {
    openPipeline();
    await screen.findAllByTestId("deal-card");
    expect(screen.getByTestId("summary-value")).toHaveTextContent("$78,500");
    expect(screen.getByTestId("summary-expected")).toHaveTextContent("$46,750");
    expect(screen.getByTestId("summary-late")).toHaveTextContent("$30,000");
    expect(screen.getByText("Late, 1 deal")).toBeVisible();
  });

  it("puts each deal in its stage's column, with its figures", async () => {
    openPipeline();
    await screen.findAllByTestId("deal-card");
    expect(cardNames("proposal")).toEqual(["Warehouse rollout"]);
    expect(cardNames("negotiation")).toEqual(["Fleet tracking"]);
    expect(cardNames("new")).toEqual([]);
    const card = within(column("negotiation")).getByTestId("deal-card");
    expect(within(card).getByText("Late")).toBeVisible();
    expect(within(card).getByText("$22.5K")).toBeVisible();
    expect(within(column("won")).getByText("No organization")).toBeVisible();
  });

  it("shows ten won deals, then all of them", async () => {
    const user = openPipeline();
    await screen.findAllByTestId("deal-card");
    expect(cardNames("won")).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "Show all 12" }));
    expect(cardNames("won")).toHaveLength(12);
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });

  it("opens a deal by clicking its card", async () => {
    const user = openPipeline();
    await user.click((await screen.findAllByText("Warehouse rollout"))[0]);
    expect(await screen.findByRole("heading", { name: "A deal" })).toBeVisible();
  });

  it("opens a deal by pressing Enter on its card", async () => {
    const user = openPipeline();
    const card = within(await screen.findByTestId("column-proposal")).getByTestId("deal-card");
    card.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "A deal" })).toBeVisible();
  });

  it("adds a deal in a column, starting at that stage", async () => {
    const user = openPipeline();
    await screen.findAllByTestId("deal-card");
    await user.click(screen.getByRole("button", { name: "Add deal in Qualified" }));
    const panel = screen.getByRole("dialog", { name: "Add deal" });
    expect(within(panel).getByLabelText(/Stage/)).toHaveValue("qualified");
    expect(within(panel).getByLabelText("Probability")).toHaveValue("25");
    await user.type(within(panel).getByLabelText(/Name/), "Depot fit-out");
    await user.type(within(panel).getByLabelText(/Value/), "$9,500");
    await user.click(within(panel).getByRole("button", { name: "Save deal" }));
    expect(await screen.findByText("Deal saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      body: { name: "Depot fit-out", stage: "qualified", value: 9500, probability: 25 },
    });
  });

  it("adds a won deal from the header, closed today", async () => {
    const user = openPipeline([]);
    await user.click(await screen.findByRole("button", { name: "Add deal" }));
    const panel = screen.getByRole("dialog", { name: "Add deal" });
    await user.selectOptions(within(panel).getByLabelText(/Stage/), "Won");
    expect(within(panel).getByLabelText("Closed on")).toHaveValue("2026-11-30");
  });

  it("says when the deals can't be loaded", async () => {
    stubApi({ "GET /deals": new Reply(400, { detail: "No pipeline today." }) });
    renderWithProviders(<PipelinePage />);
    expect(await screen.findByText("No pipeline today.")).toBeVisible();
  });
});

describe("moving a card with the keyboard", () => {
  async function pickUp() {
    const user = openPipeline();
    const card = within(await screen.findByTestId("column-proposal")).getByTestId("deal-card");
    card.focus();
    await user.keyboard("[Space]");
    return user;
  }

  const announced = () => screen.getByRole("status").textContent;

  it("tells a screen reader how to move a card", async () => {
    openPipeline();
    await screen.findAllByTestId("deal-card");
    expect(document.body).toHaveTextContent(/press Space to pick it up/);
  });

  it("says where the card is picked up, and that a cancelled move puts it back", async () => {
    const user = await pickUp();
    expect(announced()).toBe("Picked up Warehouse rollout, in Proposal, position 1 of 1.");
    await user.keyboard("[Escape]");
    expect(announced()).toBe(
      "Move cancelled. Warehouse rollout is back in Proposal, position 1 of 1.",
    );
    expect(changes(requests)).toEqual([]);
  });

  it("leaves the deal where it was when dropped without moving", async () => {
    const user = await pickUp();
    await user.keyboard("[Space]");
    expect(cardNames("proposal")).toEqual(["Warehouse rollout"]);
    expect(changes(requests)).toEqual([]);
    // The key that drops the card doesn't also open it.
    expect(screen.queryByRole("heading", { name: "A deal" })).toBeNull();
  });
});
