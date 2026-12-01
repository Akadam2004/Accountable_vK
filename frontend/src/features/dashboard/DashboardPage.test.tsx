import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import { dashboard, grace, pinToday, rollout } from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { giveElementsSize } from "../../test/size";
import type { Dashboard } from "./api";
import { DashboardPage } from "./DashboardPage";

let requests: Request[];

function show(data: Dashboard = dashboard) {
  requests = stubApi({
    "GET /dashboard": data,
    "GET /contacts": [grace],
    "GET /deals": [rollout],
    "POST /activities": {},
  });
  renderWithProviders(<DashboardPage />);
  return userEvent.setup();
}

beforeEach(() => {
  pinToday();
  giveElementsSize();
});

describe("DashboardPage", () => {
  it("greets, and says the amounts are in US dollars", async () => {
    show();
    expect(screen.getByText("Good morning. Here's where sales stand.")).toBeVisible();
    expect(screen.getByText("All amounts in US dollars")).toBeVisible();
    expect(await screen.findByTestId("revenue-total")).toHaveTextContent("$120,000");
  });

  it("shows revenue won, the win rate, this month against last, and the monthly average", async () => {
    show();
    expect(await screen.findByTestId("revenue-sub")).toHaveTextContent(
      "12 deals won. 67% of the 18 deals closed were won.",
    );
    expect(screen.getByTestId("revenue-this-month")).toHaveTextContent("$11K");
    expect(screen.getByText(/10% on October/)).toHaveTextContent("Up 10% on October");
    expect(screen.getByTestId("revenue-average")).toHaveTextContent("$10K");
  });

  it("says when no deals have closed, and when this month is down", async () => {
    show({
      ...dashboard,
      revenue: { ...dashboard.revenue, deals_won: 1, win_rate: null, change_pct: -25 },
    });
    expect(await screen.findByTestId("revenue-sub")).toHaveTextContent(
      "1 deal won. No deals closed yet.",
    );
    expect(screen.getByText(/25% on October/)).toHaveTextContent("Down 25% on October");
  });

  it("draws the running total, a point a month, with the latest total labelled", async () => {
    show();
    const chart = await screen.findByTestId("running-total-chart");
    expect(chart.querySelectorAll("circle")).toHaveLength(12);
    expect(within(chart).getByText("$120K")).toBeInTheDocument();
    // The year sits under the first month and under January.
    expect(within(chart).getAllByText("2025")).toHaveLength(1);
    expect(within(chart).getAllByText("2026")).toHaveLength(1);
  });

  it("shows a month's revenue and the total so far when hovering the line", async () => {
    show();
    const chart = await screen.findByTestId("running-total-chart");
    fireEvent.mouseMove(chart.querySelector(".recharts-wrapper")!, { clientX: 770, clientY: 100 });
    expect(await within(chart).findByText("November 2026")).toBeInTheDocument();
    expect(within(chart).getByText("$120,000 so far")).toBeInTheDocument();
  });

  it("sums up deals closed by month for screen readers, and on hover", async () => {
    show();
    const panel = (await screen.findByRole("heading", { name: "Deals closed by month" })).closest(
      "section",
    )!;
    expect(within(panel).getByText(/December 2025: 1 won, 0 lost\./)).toBeInTheDocument();
    const chart = within(panel).getByTestId("closed-deals-chart");
    fireEvent.mouseMove(chart.querySelector(".recharts-wrapper")!, { clientX: 760, clientY: 100 });
    expect(await within(chart).findByText("1 lost, $5,000")).toBeInTheDocument();
  });

  it("names each part of the open pipeline, with its full amounts", async () => {
    show();
    expect(await screen.findByTestId("pipeline-value")).toHaveTextContent("$108,500");
    expect(
      screen.getByRole("button", {
        name: "$48.5K, Proposal: $48,500 value, 1 deal at 50%",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Proposal: $24,250 expected, 1 deal at 50%" }),
    ).toBeInTheDocument();
  });

  it("draws the funnel's bars and the share carried on between them", async () => {
    show();
    const funnel = await screen.findByTestId("funnel");
    expect(
      within(funnel).getByRole("img", { name: "New: 20 deals reached this stage, $400,000" }),
    ).toBeInTheDocument();
    expect(
      within(funnel).getByRole("img", { name: "75% carried on from New to Qualified" }),
    ).toBeInTheDocument();
    expect(within(funnel).getByText("3 deals")).toBeInTheDocument();
  });

  it("lists recent activity, each linking to its record", async () => {
    show();
    const items = await screen.findAllByTestId("recent-item");
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByRole("link", { name: "Warehouse rollout" })).toHaveAttribute(
      "href",
      "/deals/3",
    );
    expect(items[0]).toHaveTextContent("Warehouse rollout, Grace Liu");
    expect(within(items[1]).getByRole("link", { name: "Grace Liu" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    // A stage change names its deal's organization.
    expect(items[2]).toHaveTextContent("Warehouse rollout, Northwind Ltd");
  });

  it("shows who added each recent activity, stage changes included (spec D7)", async () => {
    show();
    const items = await screen.findAllByTestId("recent-item");
    expect(items[0]).toHaveTextContent("Alex Morgan");
    expect(items[2]).toHaveTextContent("Maya Collins");
  });

  it("says when there's no recent activity", async () => {
    show({ ...dashboard, recent: [] });
    expect(await screen.findByText("No activity yet.")).toBeVisible();
  });

  it("logs an activity from the follow-ups", async () => {
    const user = show();
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    const panel = screen.getByRole("dialog", { name: "Log activity" });
    await user.selectOptions(within(panel).getByLabelText("Contact"), "Grace Liu");
    await user.type(within(panel).getByLabelText(/Description/), "Booked the onsite visit");
    await user.click(within(panel).getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Activity logged")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      path: "/activities",
      body: { description: "Booked the onsite visit", contact_id: 7 },
    });
  });

  it("says when the dashboard can't be loaded", async () => {
    stubApi({ "GET /dashboard": new Reply(400, { detail: "Couldn't add it up." }) });
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText("Couldn't add it up.")).toBeVisible();
  });
});
