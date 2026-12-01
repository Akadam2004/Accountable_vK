import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  api,
  hoverSlowly,
  isoDate,
  money,
  moneyShort,
  windowStart,
  type ApiActivity,
  type ApiDeal,
} from "./helpers";

const RANK: Record<string, number> = { new: 0, qualified: 1, proposal: 2, negotiation: 3, won: 4 };
const OPEN = ["new", "qualified", "proposal", "negotiation"];

/** Every dashboard figure, worked out here from the deals and activities the API lists. */
async function expectedFigures(page: Page) {
  const deals = await api(page).get<ApiDeal[]>("/deals");
  const activities = await api(page).get<ApiActivity[]>("/activities");
  const today = isoDate();
  const start = windowStart(today);
  const closed = deals.filter(
    (d) =>
      (d.stage === "won" || d.stage === "lost") && d.close_date! >= start && d.close_date! <= today,
  );
  const won = closed.filter((d) => d.stage === "won");
  const total = won.reduce((s, d) => s + d.value, 0);
  const open = deals.filter((d) => OPEN.includes(d.stage));
  const created = deals.filter(
    (d) => d.created_at.slice(0, 10) >= start && d.created_at.slice(0, 10) <= today,
  );
  return {
    total,
    won: won.length,
    closed: closed.length,
    winRate: Math.round((100 * won.length) / closed.length),
    thisMonth: won
      .filter((d) => d.close_date!.slice(0, 7) === today.slice(0, 7))
      .reduce((s, d) => s + d.value, 0),
    average: total / 12,
    openValue: open.reduce((s, d) => s + d.value, 0),
    openExpected: Math.round(open.reduce((s, d) => s + d.value * d.probability, 0) / 100),
    funnel: ["new", "qualified", "proposal", "negotiation", "won"].map((stage) =>
      created.filter((d) => RANK[d.furthest_stage] >= RANK[stage]).reduce((s, d) => s + d.value, 0),
    ),
    overdue: activities.filter((a) => a.follow_up_date && !a.done && a.follow_up_date < today)
      .length,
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

  const funnel = await page
    .locator(".funnel__bar")
    .evaluateAll((bars) => bars.map((b) => Number(b.getAttribute("data-value"))));
  expect(funnel).toEqual(expected.funnel);
  await expect(page.getByTestId("overdue-badge")).toHaveText(`${expected.overdue} overdue`);

  // On the sample data these are the mockup's figures.
  expect(expected.total).toBe(664000);
  expect(expected.openExpected).toBe(314650);
});

test("at 1280px wide the Value bar shows a part's amount whole or not at all (spec D3)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const parts = page.locator(".strip__bar:not(.strip__bar--expected) .strip__part");
  await expect(parts.first()).toBeVisible();
  const cutOff = await parts.evaluateAll((buttons) =>
    buttons.filter((button) => {
      const label = button.querySelector<HTMLElement>(".strip__label");
      if (!label || getComputedStyle(label).display === "none") return false;
      return label.getBoundingClientRect().right > button.getBoundingClientRect().right;
    }),
  );
  expect(cutOff).toHaveLength(0);
});

test("hovering a headline figure shows the full amount", async ({ page }) => {
  await page.goto("/");
  await hoverSlowly(page, page.getByTestId("revenue-average").locator(".money"));
  await expect(page.getByRole("tooltip", { name: "$55,333" })).toBeVisible();
});

test("each chart shows 12 months, and hovering a point or bar shows its full amounts", async ({
  page,
}) => {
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
  await api(page).post(`/deals/${deal.id}/move`, { stage: "won", after_id: null });

  await page.reload();
  await expect(page.getByTestId("revenue-total")).toHaveText(money(before.total + 120000));
  await expectFullAmount(page, "revenue-this-month", money(before.thisMonth + 120000));
  await expect(page.getByTestId("pipeline-value")).toHaveText(money(before.openValue - 120000));
  await expect(page.getByTestId("recent-item").first()).toContainText(
    "Moved from Negotiation to Won",
  );
  await expect(page.getByTestId("recent-item").first()).toContainText("Enterprise licence");
});

test("a new overdue follow-up raises the overdue badge", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("overdue-badge")).toHaveText("4 overdue");
  const contacts = await api(page).get<{ id: number; name: string }[]>("/contacts");
  await api(page).post("/activities", {
    type: "call",
    description: "Chase the signed order form",
    occurred_at: `${isoDate(-5)}T10:00`,
    follow_up_date: isoDate(-1),
    contact_id: contacts[0].id,
  });
  await page.reload();
  await expect(page.getByTestId("overdue-badge")).toHaveText("5 overdue");
  await expect(page.getByRole("region", { name: "Overdue" })).toContainText(
    "Chase the signed order form",
  );
});

test("follow-ups are dated by how late they are, then Today, Tomorrow and In 2 days", async ({
  page,
}) => {
  await page.goto("/");
  const rail = page.getByRole("complementary", { name: "Follow-ups" });
  await expect(
    rail.getByRole("region", { name: "Overdue" }).locator(".follow-up__when").first(),
  ).toHaveText(/^\d+ \w{3}, \d+ days? late$/);
  await expect(rail.getByRole("region", { name: "Today" }).locator(".follow-up__when")).toHaveText(
    "Today",
  );
  await expect(
    rail.getByRole("region", { name: "Coming up" }).locator(".follow-up__when"),
  ).toHaveText(["Tomorrow", "In 2 days", "In 3 days", "In 4 days"]);
});

test("Mark done shows the tick, says so with Undo, then the follow-up leaves", async ({ page }) => {
  await page.goto("/");
  const rail = page.getByRole("complementary", { name: "Follow-ups" });
  const text = "Call Dana about the revised quote";
  const box = rail.getByRole("checkbox", { name: `Mark done: ${text}` });
  await expect(page.getByTestId("overdue-badge")).toHaveText("4 overdue");

  await box.click();
  // Saved: ticked and struck through in the list for a moment, with a toast.
  await expect(box).toBeChecked();
  await expect(rail.getByTestId("follow-up").filter({ hasText: text })).toHaveClass(
    /follow-up--done/,
  );
  const toast = page.getByRole("status").filter({ hasText: `Marked done: ${text}` });
  await expect(toast).toBeVisible();
  // Then it has gone, and the badge has caught up.
  await expect(box).toHaveCount(0);
  await expect(page.getByTestId("overdue-badge")).toHaveText("3 overdue");
  const saved = await api(page).get<(ApiActivity & { description: string })[]>("/activities");
  expect(saved.find((a) => a.description === text)?.done).toBe(true);

  // Undo brings it back, not done.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box).toBeVisible();
  await expect(box).not.toBeChecked();
  await expect(page.getByTestId("overdue-badge")).toHaveText("4 overdue");
});

test("with the keyboard, Mark done moves focus to the next follow-up", async ({ page }) => {
  await page.goto("/");
  const rail = page.getByRole("complementary", { name: "Follow-ups" });
  const first = rail.getByRole("checkbox", {
    name: "Mark done: Call Dana about the revised quote",
  });
  const second = rail.getByRole("checkbox", { name: "Mark done: Send the security questionnaire" });
  await first.focus();
  await page.keyboard.press("Space");
  await expect(first).toBeChecked();
  await expect(first).toBeFocused();
  await expect(first).toHaveCount(0);
  await expect(second).toBeFocused();
  // Space again ticks the next one.
  await page.keyboard.press("Space");
  await expect(second).toBeChecked();
});

test("when Mark done can't be saved, the follow-up stays unticked and a message says why", async ({
  page,
  allowConsole,
}) => {
  allowConsole(/500 \(Internal Server Error\)/);
  await page.route("**/api/activities/*", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Couldn't save the follow-up." }),
        })
      : route.fallback(),
  );
  await page.goto("/");
  const box = page.getByRole("checkbox", { name: "Mark done: Call Dana about the revised quote" });
  await box.click();
  await expect(page.locator(".toast").getByText("Couldn't save the follow-up.")).toBeVisible();
  await expect(box).not.toBeChecked();
  await page.waitForTimeout(1600);
  await expect(box).toBeVisible();
  await expect(page.getByTestId("overdue-badge")).toHaveText("4 overdue");
});

test("recent activity shows the 10 newest, each linking to its record", async ({ page }) => {
  // Worked out from the API, because which entries are newest depends on the day the
  // sample data is seeded: before the 27th, the newest won deal closes today.
  const newest = (await api(page).get<ApiActivity[]>("/activities")).slice(0, 10);
  expect(newest.map((a) => a.type)).toContain("stage_change");
  await page.goto("/");
  const items = page.getByTestId("recent-item");
  await expect(items).toHaveCount(10);
  for (const [i, activity] of newest.entries()) {
    const record = activity.deal_id
      ? `/deals/${activity.deal_id}`
      : `/contacts/${activity.contact_id}`;
    await expect(items.nth(i)).toContainText(activity.description);
    await expect(items.nth(i).getByRole("link")).toHaveAttribute("href", record);
  }
  await items.first().getByRole("link").click();
  const title = newest[0].deal_name ?? newest[0].contact_name!;
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
});

test("Log activity under the follow-ups is a 36px secondary button (spec D6, 4.5)", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Log activity" });
  await expect(button).toBeVisible();
  expect((await button.boundingBox())!.height).toBe(36);
  expect(await button.evaluate((el) => el.classList.contains("btn--secondary"))).toBe(true);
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
