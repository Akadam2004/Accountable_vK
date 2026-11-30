import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { dragTo, hoverSlowly, isoDate, rows } from "./helpers";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "30 Nov", as a card shows today's date. */
function shortToday(): string {
  const now = new Date();
  return `${now.getDate()} ${MONTHS_SHORT[now.getMonth()]}`;
}

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const card = (page: Page, stage: string, name: string) =>
  // A card is named by its text, which starts with the deal's name.
  column(page, stage).getByRole("button", { name: new RegExp(`^${name}(?![a-z])`) });
const namesIn = (page: Page, stage: string) =>
  column(page, stage).locator(".deal-card__name, .closed-row__name").allTextContents();
const columnValue = (page: Page, stage: string) => page.locator(`.column--${stage} .column__value`);

/** The empty space at the bottom of a column. */
async function dropAtBottom(page: Page, name: string, from: string, to: string) {
  const target = column(page, to);
  const box = await target.boundingBox();
  await dragTo(page, card(page, from, name), target, { offsetY: box!.height - 30 });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/pipeline");
  await expect(column(page, "proposal").getByTestId("deal-card")).toHaveCount(4);
});

test("drag a Proposal card to Negotiation: the totals change before the save finishes", async ({
  page,
}) => {
  await expect(page.getByTestId("summary-expected")).toHaveText("$314,650");
  await expect(columnValue(page, "proposal")).toHaveText("$165K");

  // Hold the save, to see the board change before it's done.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  await dropAtBottom(page, "Claims dashboard", "proposal", "negotiation");
  await expect(card(page, "negotiation", "Claims dashboard")).toBeVisible();
  await expect(page.getByTestId("summary-expected")).toHaveText("$326,650");
  await expect(page.getByTestId("summary-value")).toHaveText("$632,000");
  await expect(columnValue(page, "proposal")).toHaveText("$117K");
  await expect(columnValue(page, "negotiation")).toHaveText("$301K");
  expect(await namesIn(page, "negotiation")).toEqual([
    "Enterprise licence",
    "Route planning",
    "Compliance module",
    "Claims dashboard",
  ]);

  const saved = page.waitForResponse((r) => r.url().includes("/move") && r.ok());
  release();
  await saved;
  await page.unroute("**/api/deals/*/move");

  await page.goto("/deals");
  await page.getByRole("searchbox", { name: "Search deals" }).fill("Claims dashboard");
  await expect(rows(page).first()).toContainText("Negotiation");
  await expect(rows(page).first()).toContainText("75%");

  await page.getByRole("link", { name: "Claims dashboard" }).click();
  await expect(
    page.getByRole("list", { name: "Timeline" }).getByTestId("timeline-entry").first(),
  ).toContainText("Moved from Proposal to Negotiation");
});

test("drag a card higher in its own column, and it stays there after a reload", async ({
  page,
}) => {
  expect(await namesIn(page, "new")).toEqual([
    "Fleet tracking pilot",
    "Practice suite",
    "Brand audit",
    "Supplier portal",
    "Staff licences",
    "Data review",
  ]);
  // Aimed at the third card: near the column's top edge the list scrolls itself while dragging.
  await dragTo(page, card(page, "new", "Data review"), card(page, "new", "Brand audit"), {
    offsetY: 8,
  });
  const expected = [
    "Fleet tracking pilot",
    "Practice suite",
    "Data review",
    "Brand audit",
    "Supplier portal",
    "Staff licences",
  ];
  await expect.poll(() => namesIn(page, "new")).toEqual(expected);
  await page.waitForLoadState("networkidle");

  await page.reload();
  await expect.poll(() => namesIn(page, "new")).toEqual(expected);
});

test("drag a card into Won: it lands where dropped, leaves the open totals, and closes today", async ({
  page,
}) => {
  await expect(page.getByTestId("summary-late")).toHaveText("$147,000");
  await dragTo(page, card(page, "negotiation", "Route planning"), card(page, "won", "Driver app"), {
    offsetY: 6,
  });

  await expect.poll(async () => (await namesIn(page, "won"))[0]).toBe("Route planning");
  const row = card(page, "won", "Route planning");
  await expect(row).toContainText(shortToday());
  await expect(page.getByTestId("summary-value")).toHaveText("$577,000");
  await expect(page.getByText("Late, 2 deals")).toBeVisible();
  await expect(page.getByTestId("summary-late")).toHaveText("$92,000");
  await expect(columnValue(page, "won")).toHaveText("$719K");

  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(async () => (await namesIn(page, "won"))[0]).toBe("Route planning");
  const deal = await page.request.get("http://127.0.0.1:8001/api/deals").then((r) => r.json());
  const moved = deal.find((d: { name: string }) => d.name === "Route planning");
  expect(moved).toMatchObject({ stage: "won", probability: 100, close_date: isoDate() });
});

test("when the save fails, the card and the totals go back and a message says so", async ({
  page,
  allowConsole,
}) => {
  allowConsole(/status of 500/);
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Internal error" }),
    }),
  );

  await dropAtBottom(page, "Annual contract", "proposal", "won");
  await expect(
    page.getByText("Couldn't save the move. The deal is back where it was.", { exact: true }),
  ).toBeVisible();
  await expect(card(page, "proposal", "Annual contract")).toBeVisible();
  await expect
    .poll(() => namesIn(page, "proposal"))
    .toEqual(["Annual contract", "Project tracking", "Claims dashboard", "POS upgrade"]);
  await expect(page.getByTestId("summary-value")).toHaveText("$632,000");
  await expect(page.getByTestId("summary-expected")).toHaveText("$314,650");
  await expect(columnValue(page, "proposal")).toHaveText("$165K");
});

test("move a card with the keyboard alone", async ({ page }) => {
  const annual = card(page, "proposal", "Annual contract");
  await annual.focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#DndLiveRegion-0, [id^=DndLiveRegion]").first()).toContainText(
    "Picked up Annual contract, in Proposal, position 1 of 4.",
  );
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(250);
  await page.keyboard.press("Space");

  await expect(card(page, "negotiation", "Annual contract")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(card(page, "negotiation", "Annual contract")).toBeVisible();
  await expect(column(page, "proposal").getByTestId("deal-card")).toHaveCount(3);

  // Within a column: Space, down, Space.
  const before = await namesIn(page, "new");
  await card(page, "new", before[0]).focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(250);
  await page.keyboard.press("Space");
  await expect.poll(() => namesIn(page, "new")).toEqual([before[1], before[0], ...before.slice(2)]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(() => namesIn(page, "new")).toEqual([before[1], before[0], ...before.slice(2)]);
});

test("Escape cancels a keyboard move", async ({ page }) => {
  await card(page, "proposal", "Annual contract").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(250);
  await page.keyboard.press("Escape");
  await expect(card(page, "proposal", "Annual contract")).toBeVisible();
  await expect(column(page, "negotiation").getByTestId("deal-card")).toHaveCount(3);
});

test("clicking a card opens its deal page, and so does Enter", async ({ page }) => {
  await card(page, "qualified", "Warehouse rollout").click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Warehouse rollout" })).toBeVisible();

  await page.goto("/pipeline");
  await card(page, "won", "Case portal").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Case portal" })).toBeVisible();
});

test("+ on Qualified opens the form at Qualified, and the new card goes at the bottom", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add deal in Qualified" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await expect(panel.getByLabel(/^Stage/)).toHaveValue("qualified");
  await expect(panel.getByLabel("Probability")).toHaveValue("25");
  await panel.getByLabel(/^Name/).fill("Store analytics");
  await panel.getByLabel(/^Value/).fill("21000");
  await panel.getByRole("button", { name: "Save deal" }).click();
  await expect(panel).toBeHidden();
  await expect.poll(async () => (await namesIn(page, "qualified")).at(-1)).toBe("Store analytics");
  await expect(page.locator(".column--qualified .column__count")).toContainText("6");
});

test("the 3 late cards carry the Late badge, and the summary says 3 late and their value", async ({
  page,
}) => {
  const late = page
    .getByTestId("deal-card")
    .filter({ has: page.getByText("Late", { exact: true }) });
  await expect(late).toHaveCount(3);
  await expect(late.locator(".deal-card__name")).toHaveText([
    "Booking integration",
    "Annual contract",
    "Route planning",
  ]);
  await expect(page.getByText("Late, 3 deals")).toBeVisible();
  await expect(page.getByTestId("summary-late")).toHaveText("$147,000");
});

test("hovering a column total shows the full amount", async ({ page }) => {
  await hoverSlowly(page, columnValue(page, "won").locator(".money"));
  await expect(page.getByRole("tooltip", { name: "$664,000" })).toBeVisible();
});

test("Show all 24 expands Won", async ({ page }) => {
  await expect(column(page, "won").getByTestId("deal-card")).toHaveCount(10);
  await column(page, "won").getByRole("button", { name: "Show all 24" }).click();
  await expect(column(page, "won").getByTestId("deal-card")).toHaveCount(24);
  await expect(column(page, "won").getByRole("button", { name: "Show all 24" })).toHaveCount(0);
});

test("at 1280px wide all six columns are visible with no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const stage of ["new", "qualified", "proposal", "negotiation", "won", "lost"]) {
    const box = await page.locator(`.column--${stage}`).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
  }
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(sideways).toBe(false);
  // The header fits too, with the mode toggle at its right.
  const header = page.locator(".pipeline__head");
  expect(await header.evaluate((h) => h.scrollWidth <= h.clientWidth)).toBe(true);
  const toggle = await page.getByRole("button", { name: "Switch to dark mode" }).boundingBox();
  expect(toggle!.x + toggle!.width).toBeLessThanOrEqual(1280);
  // Won and Lost are a little narrower than the open columns.
  const open = (await page.locator(".column--new").boundingBox())!.width;
  const won = (await page.locator(".column--won").boundingBox())!.width;
  expect(won / open).toBeGreaterThan(0.7);
  expect(won / open).toBeLessThan(0.9);
});
