import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Spec N5: each screen is ready, and each action shows its result, in under 500ms.
const LIMIT_MS = 500;

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function timed(action: () => Promise<void>, done: () => Promise<void>): Promise<number> {
  const start = Date.now();
  await action();
  await done();
  return Date.now() - start;
}

type Screen = { name: string; ready: (page: Page) => Locator };

const SCREENS: Screen[] = [
  { name: "Dashboard", ready: (p) => p.getByTestId("recent-item").first() },
  { name: "Organizations", ready: (p) => p.getByRole("link", { name: "Westbrook Council" }) },
  { name: "Contacts", ready: (p) => p.getByRole("link", { name: "Yuki Sato" }) },
  { name: "Deals", ready: (p) => p.getByRole("link", { name: "Contract review" }) },
  { name: "Pipeline", ready: (p) => p.getByTestId("column-lost").getByTestId("deal-card").first() },
];

test("each screen is ready in under 500ms after navigating from the sidebar", async ({ page }) => {
  await page.goto("/");
  await expect(SCREENS[0].ready(page)).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  const timings: Record<string, number[]> = {};

  // One warm-up round, then five measured ones.
  for (let round = 0; round < 6; round++) {
    for (const screen of [...SCREENS.slice(1), SCREENS[0]]) {
      const ms = await timed(
        () => nav.getByRole("link", { name: screen.name }).click(),
        () => expect(screen.ready(page)).toBeVisible(),
      );
      if (round > 0) (timings[screen.name] ??= []).push(ms);
    }
  }

  const medians = Object.fromEntries(
    Object.entries(timings).map(([name, ms]) => [name, median(ms)]),
  );
  console.log("Median milliseconds to ready:", medians);
  for (const [name, ms] of Object.entries(medians)) expect(ms, name).toBeLessThan(LIMIT_MS);
});

test("saving a form shows its result in under 500ms", async ({ page }) => {
  await page.goto("/organizations");
  const timings: number[] = [];
  for (let i = 0; i < 6; i++) {
    await page.getByRole("button", { name: "Add organization" }).click();
    const panel = page.getByRole("dialog", { name: "Add organization" });
    await panel.getByLabel(/^Name/).fill(`Speed Test ${i}`);
    const ms = await timed(
      () => panel.getByRole("button", { name: "Save organization" }).click(),
      () => expect(page.getByRole("link", { name: `Speed Test ${i}` })).toBeVisible(),
    );
    if (i > 0) timings.push(ms);
  }
  console.log("Median milliseconds to save:", median(timings));
  expect(median(timings)).toBeLessThan(LIMIT_MS);
});

test("dropping a card shows its result in under 500ms", async ({ page }) => {
  await page.goto("/pipeline");
  const card = (stage: string) =>
    page.getByTestId(`column-${stage}`).getByRole("button", { name: /^Project tracking(?![a-z])/ });
  await expect(card("proposal")).toBeVisible();
  const timings: number[] = [];
  let from = "proposal";
  for (let i = 0; i < 6; i++) {
    const to = from === "proposal" ? "negotiation" : "proposal";
    // Drag over the other column, then time from the drop to the card showing there.
    const source = (await card(from).boundingBox())!;
    const target = (await page.getByTestId(`column-${to}`).boundingBox())!;
    const [x, y] = [source.x + source.width / 2, source.y + 20];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 6, y + 6, { steps: 4 });
    await page.mouse.move(target.x + target.width / 2, target.y + target.height - 30, {
      steps: 20,
    });
    const ms = await timed(
      () => page.mouse.up(),
      () => expect(card(to)).toBeVisible(),
    );
    if (i > 0) timings.push(ms);
    from = to;
    // Until the drop animation ends, the card is hidden under its overlay, so the next drag
    // would press on the overlay and never start. On a slower machine, such as GitHub's
    // runner, the animation is still running when the next drag begins.
    await expect(page.locator(".deal-card--overlay")).toHaveCount(0);
  }
  console.log("Median milliseconds from drop to the card in its new column:", median(timings));
  expect(median(timings)).toBeLessThan(LIMIT_MS);
});
