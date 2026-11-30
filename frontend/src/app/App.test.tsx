import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { stubApi } from "../test/api";
import {
  dashboard,
  fleet,
  grace,
  graceDetail,
  harbor,
  northwind,
  northwindDetail,
  pinToday,
  renewal,
  rollout,
  rolloutDetail,
  sam,
} from "../test/records";
import { giveElementsSize } from "../test/size";
import { App } from "./App";

function openAt(path: string) {
  window.history.pushState({}, "", path);
  render(<App />);
  return screen.getByRole("navigation", { name: "Main" });
}

beforeEach(() => {
  pinToday();
  giveElementsSize();
  stubApi({
    "GET /dashboard": dashboard,
    "GET /organizations": [northwind, harbor],
    "GET /contacts": [grace, sam],
    "GET /deals": [rollout, fleet, renewal],
    "GET /organizations/1": northwindDetail,
    "GET /contacts/7": graceDetail,
    "GET /deals/3": rolloutDetail,
    "GET /activities?contact_id=7": [],
    "GET /activities?deal_id=3": [],
  });
});

describe("App", () => {
  it("opens on the dashboard, with today's date in the sidebar", async () => {
    const sidebar = openAt("/");
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    expect(within(sidebar).getByText("Accountable")).toBeInTheDocument();
    expect(within(sidebar).getByTestId("today")).toHaveTextContent("30 November 2026");
  });

  it("goes to each section from the sidebar", async () => {
    const user = userEvent.setup();
    const sidebar = openAt("/");
    const go = (name: string) => user.click(within(sidebar).getByRole("link", { name }));

    await go("Organizations");
    expect(await screen.findByRole("link", { name: "Harbor Logistics" })).toBeInTheDocument();
    await go("Contacts");
    expect(await screen.findByRole("link", { name: "Sam Okafor" })).toBeInTheDocument();
    await go("Deals");
    expect(await screen.findByRole("link", { name: "Fleet tracking" })).toBeInTheDocument();
    await go("Pipeline");
    expect(await screen.findByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
    await user.click(within(sidebar).getByRole("link", { name: "Dashboard" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });

  it("folds the sidebar to labelled icons on the pipeline", async () => {
    const sidebar = openAt("/pipeline");
    expect(await screen.findByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
    expect(within(sidebar).getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals");
    expect(within(sidebar).queryByText("Accountable")).toBeNull();
    expect(within(sidebar).queryByTestId("today")).toBeNull();
  });

  it.each([
    ["/", "Dashboard"],
    ["/organizations", "Organizations"],
    ["/contacts", "Contacts"],
    ["/deals", "Deals"],
    ["/pipeline", "Pipeline"],
    ["/organizations/1", "Northwind Ltd"],
    ["/contacts/7", "Grace Liu"],
    ["/deals/3", "Warehouse rollout"],
    ["/deals/99", "That deal doesn't exist."],
    ["/reports", "Page not found"],
  ])("puts the mode toggle in the header at %s (spec 4.4)", async (path, title) => {
    openAt(path);
    const heading = await screen.findByRole("heading", { level: 1, name: title });
    const toggles = screen.getAllByRole("button", { name: "Switch to dark mode" });
    expect(toggles).toHaveLength(1);
    expect(toggles[0].closest("header")).toContainElement(heading);
  });

  it("says when there's nothing at an address, with the way back", async () => {
    openAt("/reports");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });
});
