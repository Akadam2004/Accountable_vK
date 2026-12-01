import { expect, test } from "./fixtures";
import { longDate } from "./helpers";

const SECTIONS = [
  { name: "Dashboard", path: "/" },
  { name: "Organizations", path: "/organizations" },
  { name: "Contacts", path: "/contacts" },
  { name: "Deals", path: "/deals" },
  { name: "Pipeline", path: "/pipeline" },
];

test("/ is the dashboard, with sample figures", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByTestId("revenue-total")).toHaveText("$664,000");
  await expect(page.getByTestId("pipeline-value")).toHaveText("$632,000");
  await expect(page.getByTestId("recent-item")).toHaveCount(10);
});

test("each section shows sample records", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.locator("table tbody tr")).toHaveCount(20);
  await page.goto("/contacts");
  await expect(page.locator("table tbody tr")).toHaveCount(40);
  await page.goto("/deals");
  await expect(page.locator("table tbody tr")).toHaveCount(60);
  await page.goto("/pipeline");
  await expect(page.getByTestId("column-new").getByTestId("deal-card")).toHaveCount(6);
});

test("the sidebar reaches every section, marks the current one and shows today's date", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByText(longDate())).toBeVisible();

  for (const section of SECTIONS) {
    await nav.getByRole("link", { name: section.name }).click();
    await expect(page).toHaveURL(section.path);
    await expect(page.getByRole("heading", { level: 1, name: section.name })).toBeVisible();
    await expect(nav.getByRole("link", { name: section.name })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test("the pipeline shows the icon rail, with a label for each icon", async ({ page }) => {
  await page.goto("/pipeline");
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const section of SECTIONS) {
    const link = nav.getByRole("link", { name: section.name });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("aria-label", section.name);
  }
  // The rail is narrow, with no wordmark or date.
  const box = await nav.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(72);
  await expect(nav.getByText("Accountable")).toHaveCount(0);

  await nav.getByRole("link", { name: "Deals" }).hover();
  await expect(page.getByRole("tooltip", { name: "Deals" })).toBeVisible();
});

test("every request goes to 127.0.0.1 and the three fonts load from the app", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await page.goto("/");
  await page.evaluate(async () => {
    await Promise.all([
      document.fonts.load('400 16px "Instrument Sans"'),
      document.fonts.load('400 16px "Instrument Serif"'),
      document.fonts.load('400 16px "JetBrains Mono"'),
    ]);
  });
  for (const section of SECTIONS) {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: section.name })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: section.name })).toBeVisible();
  }
  await page.waitForLoadState("networkidle");

  const outside = requests.filter(
    (url) => !/^(https?:\/\/127\.0\.0\.1:5174\/|data:|blob:)/.test(url),
  );
  expect(outside, "requests that leave the computer").toEqual([]);

  const fonts = requests.filter((url) => /\.woff2?(\?|$)/.test(url));
  for (const family of ["instrument-sans", "instrument-serif", "jetbrains-mono"]) {
    expect(
      fonts.some((url) => url.includes(family)),
      `${family} is served by the app`,
    ).toBeTruthy();
  }
  const loaded = await page.evaluate(() =>
    ["Instrument Sans", "Instrument Serif", "JetBrains Mono"].map((family) =>
      document.fonts.check(`400 16px "${family}"`),
    ),
  );
  expect(loaded).toEqual([true, true, true]);
});

test("unknown addresses show the not-found page", async ({ page }) => {
  await page.goto("/no-such-page");
  const heading = page.getByRole("heading", { level: 1, name: "Page not found" });
  await expect(heading).toBeVisible();
  // The way out is the primary action, at the right of the header row (spec 4.4).
  const link = page.getByRole("link", { name: "Go to the dashboard" });
  const header = heading.locator("xpath=ancestor::header[1]");
  await expect(header.getByRole("link", { name: "Go to the dashboard" })).toBeVisible();
  const titleBox = (await heading.boundingBox())!;
  const linkBox = (await link.boundingBox())!;
  expect(linkBox.x).toBeGreaterThan(titleBox.x + titleBox.width);
  expect(linkBox.height).toBe(36);
  await link.click();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
});
