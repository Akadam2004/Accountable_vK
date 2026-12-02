import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { menuButton, useDarkMode } from "./helpers";

/** Axe's WCAG 2 A and AA rules, which include field labels and colour contrast. */
async function violations(page: Page) {
  // Let entry animations finish, so contrast is measured on the final colours.
  await page.waitForTimeout(250);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes
      .slice(0, 5)
      .map((n) => `${n.target.join(" ")}: ${n.failureSummary?.split("\n").slice(1, 2).join("")}`),
  }));
}

const SCREENS = [
  { name: "dashboard", path: "/", ready: (p: Page) => p.getByTestId("revenue-total") },
  {
    name: "organizations",
    path: "/organizations",
    ready: (p: Page) => p.getByRole("link", { name: "Northwind Ltd" }),
  },
  {
    name: "contacts",
    path: "/contacts",
    ready: (p: Page) => p.getByRole("link", { name: "Grace Liu" }),
  },
  {
    name: "deals",
    path: "/deals",
    ready: (p: Page) => p.getByRole("link", { name: "Annual contract" }),
  },
  { name: "pipeline", path: "/pipeline", ready: (p: Page) => p.getByTestId("deal-card").first() },
];

// Every case runs in both modes, since dark mode meets the same contrast rules (spec M4).
for (const mode of ["light", "dark"]) {
  test.describe(`in ${mode} mode`, () => {
    if (mode === "dark") {
      test.beforeEach(({ page }) => useDarkMode(page));
      test.afterEach(({ page }) =>
        expect(page.locator("html")).toHaveAttribute("data-theme", "dark"),
      );
    }
    checkEveryScreen();
  });
}

function checkEveryScreen() {
  for (const screen of SCREENS) {
    test(`the ${screen.name} screen has no WCAG A or AA violations`, async ({ page }) => {
      await page.goto(screen.path);
      await expect(screen.ready(page)).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  }

  for (const record of ["Northwind Ltd", "Grace Liu", "Annual contract"]) {
    test(`the record page for ${record} has no violations`, async ({ page }) => {
      const list =
        record === "Northwind Ltd"
          ? "/organizations"
          : record === "Grace Liu"
            ? "/contacts"
            : "/deals";
      await page.goto(list);
      await page.getByRole("link", { name: record }).click();
      await expect(page.getByRole("heading", { level: 1, name: record })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  }

  test("with a form open there are no violations", async ({ page }) => {
    await page.goto("/deals");
    await page.getByRole("button", { name: "Add deal" }).click();
    const panel = page.getByRole("dialog", { name: "Add deal" });
    await expect(panel).toBeVisible();
    // With its errors showing, too.
    await panel.getByRole("button", { name: "Save deal" }).click();
    await expect(panel.getByText("Name is required.")).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test("with a delete dialog open there are no violations", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Delete Northwind Ltd" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete Northwind Ltd?" });
    await expect(dialog).toContainText("will be kept");
    expect(await violations(page)).toEqual([]);
  });

  test("with the activity form open on a timeline there are no violations", async ({ page }) => {
    await page.goto("/contacts");
    await page.getByRole("link", { name: "Peter Lang" }).click();
    await page.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByRole("form", { name: "Log activity" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test("an organization's page with its timeline, and with its activity form open, has no violations", async ({
    page,
  }) => {
    await page.goto("/organizations");
    await page.getByRole("link", { name: "Northwind Ltd" }).click();
    await expect(page.getByTestId("timeline-entry").first()).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByRole("form", { name: "Log activity" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test("with the user menu open there are no violations", async ({ page }) => {
    await page.goto("/deals");
    await menuButton(page).click();
    await expect(page.getByRole("menuitem", { name: "Export all data" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}
