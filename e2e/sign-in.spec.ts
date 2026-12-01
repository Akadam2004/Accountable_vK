import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { API_URL, expect, signedInState, test } from "./fixtures";
import { api, useDarkMode } from "./helpers";

const SIGN_IN = "Sign in as Alex Morgan";

const signInScreen = (page: Page) => page.getByRole("heading", { level: 1, name: "Sign in" });

test.describe("signed out", () => {
  test.use({ signedIn: false });

  for (const [path, ready] of [
    ["/", "Dashboard"],
    ["/organizations", "Organizations"],
    ["/pipeline", "Pipeline"],
    ["/reports", "Page not found"],
  ]) {
    test(`${path} shows the sign-in screen, then the page asked for (spec U1, U8)`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(signInScreen(page)).toBeVisible();
      await expect(
        page.getByText("This copy runs on this computer with sample data. No password needed."),
      ).toBeVisible();
      await expect(page.getByLabel("Password")).toHaveCount(0);

      await page.getByRole("button", { name: SIGN_IN }).click();
      await expect(page.getByRole("heading", { level: 1, name: ready })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path);
    });
  }

  test("a record's page shows after signing in at its address", async ({ page }) => {
    const organizations = await api(page).get<{ id: number; name: string }[]>("/organizations");
    const northwind = organizations.find((o) => o.name === "Northwind Ltd")!;
    await page.goto(`/organizations/${northwind.id}`);
    await expect(signInScreen(page)).toBeVisible();
    await page.getByRole("button", { name: SIGN_IN }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Northwind Ltd" })).toBeVisible();
  });

  test("the API refuses the app's calls with no sign-in (spec U1)", async ({ request }) => {
    for (const path of ["/api/dashboard", "/api/deals", "/api/me", "/api/organizations/1"]) {
      const response = await request.get(`${API_URL}${path}`);
      expect(response.status(), path).toBe(401);
      expect(await response.json()).toEqual({ detail: "Sign in to continue." });
    }
  });

  test("the sign-in screen has no sidebar or top bar (spec 4.4, 4.6)", async ({ page }) => {
    await page.goto("/deals");
    await expect(signInScreen(page)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await expect(page.getByRole("banner")).toHaveCount(0);
  });

  for (const mode of ["light", "dark"] as const) {
    test(`axe finds no problems on the sign-in screen in ${mode} mode (spec M2)`, async ({
      page,
    }) => {
      if (mode === "dark") await useDarkMode(page);
      await page.goto("/");
      await expect(page.getByRole("button", { name: SIGN_IN })).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
});

test("a reload and a new tab stay signed in (spec U3, C19)", async ({ page, context }) => {
  await page.goto("/deals");
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();

  const tab = await context.newPage();
  await tab.goto("/pipeline");
  await expect(tab.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  await expect(signInScreen(tab)).toHaveCount(0);
});

test.describe("a token the API refuses", () => {
  // As after the API restarts, when it makes a new stand-in token.
  test.use({ storageState: signedInState("a-token-from-before-a-restart") });

  test("shows the sign-in screen at the same address, saying the session ended (spec U3)", async ({
    page,
    allowConsole,
  }) => {
    allowConsole(/status of 401/);
    await page.goto("/contacts");
    await expect(signInScreen(page)).toBeVisible();
    await expect(page.getByText("Your session has ended. Sign in again.")).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/contacts");

    await page.getByRole("button", { name: SIGN_IN }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
    await expect(page.getByText("Your session has ended. Sign in again.")).toHaveCount(0);
  });
});
