import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, hoverSlowly, isoDate, money, moneyShort, windowStart, type ApiActivity, type ApiDeal } from "./helpers";

const RANK: Record<string, number> = { new: 0, qualified: 1, proposal: 2, negotiation: 3, won: 4 };
const OPEN = ["new", "qualified", "proposal", "negotiation"];

/** Every dashboard figure, worked out here from the deals and activities the API lists. */
async function expectedFigures(page: Page) {
  const deals = await api(page).get<ApiDeal[]>("/deals");
  const activities = await api(page).get<ApiActivity[]>("/activities");
  const today = isoDate();
  const start = windowStart(today);
  const closed = deals.filter((d) => (d.stage === "won" || d.stage === "lost") && d.close_date! >= start && d.close_date! <= today);
  const won = closed.filter((d) => d.stage === "won");
  const total = won.reduce((s, d) => s + d.value, 0);
  const open = deals.filter((d) => OPEN.includes(d.stage));
  const created = deals.filter((d) => d.created_at.slice(0, 10) >= start && d.created_at.slice(0, 10) <= today);
  return {
    total,
    won: won.length,
    closed: closed.length,
    winRate: Math.round((100 * won.length) / closed.length),
    thisMonth: won.filter((d) => d.close_date!.slice(0, 7) === today.slice(0, 7)).reduce((s, d) => s + d.value, 0),
    average: total / 12,
    openValue: open.reduce((s, d) => s + d.value, 0),
    openExpected: Math.round(open.reduce((s, d) => s + d.value * d.probability, 0) / 100),
    funnel: ["new", "qualified", "proposal", "negotiation", "won"].map((stage) =>
      created.filter((d) => RANK[d.furthest_stage] >= RANK[stage]).reduce((s, d) => s + d.value, 0),
    ),
    overdue: activities.filter((a) => a.follow_up_date && !a.done && a.follow_up_date < today).length,
  };
}

/** Hovering a short figure shows its full amount. */
async function expectFullAmount(page: Page, testId: string, amount: string) {
  await hoverSlowly(page, page.getByTestId(testId).locator(".money"));
  await expect(page.getByRole("tooltip", { name: amount })).toBeVisible();
  await page.mouse.move(2, 2, { steps: 8 });
}

test("the figures match the data from the API", async ({ page }) => {
  await page.goto("/");
  const expected = await expectedFigures(page);

  await expect(page.getByTestId("revenue-total")).toHaveText(money(expected.total));
  await expect(page.getByTestId("revenue-sub")).toHaveText(
    `${expected.won} deals won. ${expected.winRate}% of the ${expected.closed} deals closed were won.`,
  );
  await expect(page.getByTestId("revenue-this-month")).toHaveText(moneyShort(expected.thisMonth));
  await expectFullAmount(page, "revenue-this-month", money(expected.thisMonth));
  await expectFullAmount(page, "revenue-average", money(expected.average));
  await expect(page.getByTestId("pipeline-value")).toHaveText(money(expected.openValue));
  await expect(page.getByTestId("pipeline-expected")).toHaveText(money(expected.openExpected));

  const funnel = await page.locator(".funnel__bar").evaluateAll((bars) => bars.map((b) => Number(b.getAttribute("data-value"))));
  expect(funnel).toEqual(expected.funnel);
  await expect(page.getByTestId("overdue-badge")).toHaveText(`${expected.overdue} overdue`);

  // On the sample data these are the mockup's figures.
  expect(expected.total).toBe(664000);
  expect(expected.openExpected).toBe(314650);
});

test("hovering a headline figure shows the full amount", async ({ page }) => {
  await page.goto("/");
  await hoverSlowly(page, page.getByTestId("revenue-average").locator(".money"));
  await expect(page.getByRole("tooltip", { name: "$55,333" })).toBeVisible();
});

test("each chart shows 12 months, and hovering a point or bar shows its full amounts", async ({ page }) => {
  await page.goto("/");
  const line = page.getByTestId("running-total-chart");
  await expect(line.locator(".recharts-xAxis .recharts-cartesian-axis-tick")).toHaveCount(12);
  const lastDot = line.locator(".recharts-area-dots g").last();
  const box = (await lastDot.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 40);
  const lineTip = line.locator(".chart-tooltip");
  await expect(lineTip).toContainText("$664,000 so far");
  await expect(lineTip).toContainText("won this month");

  const bars = page.getByTestId("closed-deals-chart");
  await expect(bars.locator(".recharts-xAxis .recharts-cartesian-axis-tick")).toHaveCount(12);
  await hoverSlowly(page, bars.locator(".recharts-bar-rectangle").first());
  const barTip = bars.locator(".chart-tooltip");
  await expect(barTip).toContainText(/\d+ won, \$[\d,]+/);
  await expect(barTip).toContainText(/\d+ lost, \$[\d,]+/);

  await hoverSlowly(page, page.locator(".funnel__bar").first());
  await expect(page.getByRole("tooltip")).toContainText("60 deals reached this stage");
  await expect(page.getByRole("tooltip")).toContainText("$1,708,000");

  await page.mouse.move(2, 2, { steps: 8 });
  await hoverSlowly(page, page.locator(".strip__part").first());
  await expect(page.getByRole("tooltip")).toContainText("$74,000 value");
});

test("moving a deal to Won raises revenue won and this month", async ({ page }) => {
  await page.goto("/");
  const before = await expectedFigures(page);
  const deals = await api(page).get<ApiDeal[]>("/deals");
  const deal = deals.find((d) => d.name === "Enterprise licence")!;
  const response = await page.request.post(`http://127.0.0.1:8001/api/deals/${deal.id}/move`, {
    data: { stage: "won", index: 0 },
  });
  expect(response.ok()).toBeTruthy();

  await page.reload();
  await expect(page.getByTestId("revenue-total")).toHaveText(money(before.total + 120000));
  await expectFullAmount(page, "revenue-this-month", money(before.thisMonth + 120000));
  await expect(page.getByTestId("pipeline-value")).toHaveText(money(before.openValue - 120000));
  await expect(page.getByTestId("recent-item").first()).toContainText("Moved from Negotiation to Won");
  await expect(page.getByTestId("recent-item").first()).toContainText("Enterprise licence");
});

test("a new overdue follow-up raises the overdue badge", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("overdue-badge")).toHaveText("4 overdue");
  const contacts = await api(page).get<{ id: number; name: string }[]>("/contacts");
  const response = await page.request.post("http://127.0.0.1:8001/api/activities", {
    data: {
      type: "call", description: "Chase the signed order form", occurred_at: `${isoDate(-5)}T10:00`,
      follow_up_date: isoDate(-1), contact_id: contacts[0].id,
    },
  });
  expect(response.ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByTestId("overdue-badge")).toHaveText("5 overdue");
  await expect(page.getByRole("region", { name: "Overdue" })).toContainText("Chase the signed order form");
});

test("recent activity shows the 10 newest, each linking to its record", async ({ page }) => {
  await page.goto("/");
  const items = page.getByTestId("recent-item");
  await expect(items).toHaveCount(10);
  for (const item of await items.all()) {
    await expect(item.getByRole("link")).toHaveAttribute("href", /^\/(deals|contacts)\/\d+$/);
  }
  await expect(items.first()).toContainText("Moved from Proposal to Negotiation");
  await items.first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Compliance module" })).toBeVisible();
});

test("Log activity on the dashboard adds a follow-up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.getByLabel(/^Description/).fill("Send the renewal pack");
  await panel.getByLabel("Contact").selectOption({ label: "Priya Nair" });
  await panel.getByLabel("Follow-up date").fill(isoDate());
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("region", { name: "Today" })).toContainText("Send the renewal pack");
});
