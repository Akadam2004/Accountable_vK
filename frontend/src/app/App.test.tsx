import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { session } from "../lib/session";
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
import type { Me } from "./me";

const alex: Me = {
  id: 1,
  name: "Alex Morgan",
  email: "alex.morgan@example.com",
  initials: "AM",
  time_zone: null,
};

function openAt(path: string) {
  window.history.pushState({}, "", path);
  render(<App />);
  return screen.findByRole("navigation", { name: "Main" });
}

function stubTheApi(me: Me = alex) {
  stubApi({
    "POST /_stand-in/sign-in": { access_token: "stand-in-token" },
    "GET /me": me,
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
}

beforeEach(async () => {
  pinToday();
  giveElementsSize();
  stubTheApi();
  await session.ready;
  await session.signInAsStandIn();
});

afterEach(() => session.signOut());

describe("signed out", () => {
  beforeEach(() => session.signOut());

  it.each(["/", "/deals/3", "/reports"])(
    "shows the sign-in screen at %s, then the page asked for (spec U1)",
    async (path) => {
      const user = userEvent.setup();
      window.history.pushState({}, "", path);
      render(<App />);
      expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
      expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
      expect(window.location.pathname).toBe(path);

      await user.click(screen.getByRole("button", { name: "Sign in as Alex Morgan" }));
      expect(await screen.findByRole("navigation", { name: "Main" })).toBeInTheDocument();
      expect(window.location.pathname).toBe(path);
    },
  );
});

/** Every page, and its title. */
const PAGES: [string, string][] = [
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
];

describe("App", () => {
  it("shows the team's date in the sidebar (spec C23)", async () => {
    // 3am in London: 30 November in Tokyo, this computer's zone, but still the 29th in New York.
    vi.stubEnv("TZ", "Asia/Tokyo");
    vi.setSystemTime(new Date("2026-11-30T03:00:00Z"));
    stubTheApi({ ...alex, time_zone: "America/New_York" });
    const sidebar = await openAt("/");
    expect(within(sidebar).getByTestId("today")).toHaveTextContent("Sunday 29 November 2026");
  });

  it("opens on the dashboard, with today's date in the sidebar", async () => {
    const sidebar = await openAt("/");
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    expect(within(sidebar).getByText("Accountable")).toBeInTheDocument();
    expect(within(sidebar).getByTestId("today")).toHaveTextContent("30 November 2026");
  });

  it("goes to each section from the sidebar", async () => {
    const user = userEvent.setup();
    const sidebar = await openAt("/");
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
    const sidebar = await openAt("/pipeline");
    expect(await screen.findByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
    expect(within(sidebar).getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals");
    expect(within(sidebar).queryByText("Accountable")).toBeNull();
    expect(within(sidebar).queryByTestId("today")).toBeNull();
  });

  it.each(PAGES)(
    "puts the user menu at the right end of the top bar at %s, and nothing for the theme in the header (spec 4.4, U9)",
    async (path, title) => {
      await openAt(path);
      const heading = await screen.findByRole("heading", { level: 1, name: title });
      const bar = screen.getByTestId("top-bar");
      const menu = await within(bar).findByRole("button", { name: "AM, menu for Alex Morgan" });
      expect(bar.lastElementChild).toBe(menu);
      expect(screen.getAllByRole("button", { name: "AM, menu for Alex Morgan" })).toHaveLength(1);
      expect(
        within(heading.closest("header")!).queryByRole("button", { name: /mode|theme/i }),
      ).toBeNull();
    },
  );

  it.each(PAGES)(
    "puts the top bar, with the search, over the page at %s (spec 4.4, S1)",
    async (path, title) => {
      await openAt(path);
      const heading = await screen.findByRole("heading", { level: 1, name: title });
      const bar = screen.getByTestId("top-bar");
      const search = within(bar).getByRole("combobox", {
        name: "Search organizations, contacts and deals",
      });
      expect(search).toHaveAttribute("placeholder", "Search organizations, contacts and deals");
      expect(screen.getAllByTestId("top-bar")).toHaveLength(1);
      expect(bar.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    },
  );

  it("says when there's nothing at an address, with the way back", async () => {
    await openAt("/reports");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });
});
