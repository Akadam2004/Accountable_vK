import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { hoverSlowly, menuButton, pickTheme, useDarkMode } from "./helpers";

// The token values in spec 4.2 that these tests look for.
const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const LIGHT_RAISED = "rgb(255, 255, 255)";
const RAISED = "rgb(11, 42, 53)";
const SEA_MIST = "rgb(205, 216, 219)";
const MIDNIGHT = "rgb(7, 59, 76)";

const body = (page: Page) => page.locator("body");
const colourScheme = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

async function openDashboard(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("revenue-total")).toBeVisible();
}

/** A theme stored before the page opens, as an earlier visit would have left it. */
async function storeTheme(page: Page, theme: string) {
  await page.addInitScript((value) => localStorage.setItem("accountable-theme", value), theme);
}

/** The ticked theme in the user menu, which is then closed again. */
async function tickedTheme(page: Page): Promise<string | null> {
  await menuButton(page).click();
  const ticked = await page
    .getByRole("menu")
    .getByRole("menuitemradio", { checked: true })
    .textContent();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  return ticked;
}

test("with no choice made, the page follows the device's setting, and changes with it while open (spec M5)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openDashboard(page);
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
  expect(await colourScheme(page)).toBe("dark");
  expect(await tickedTheme(page)).toBe("System");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
});

test("Light or Dark from the menu applies at once, and is kept over a reload and in a new tab (spec M1, M3)", async ({
  page,
}) => {
  await openDashboard(page);
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);

  await pickTheme(page, "Dark");
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);

  await page.reload();
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
  expect(await tickedTheme(page)).toBe("Dark");

  const tab = await page.context().newPage();
  await tab.goto("/pipeline");
  await expect(tab.getByTestId("deal-card").first()).toBeVisible();
  await expect(body(tab)).toHaveCSS("background-color", DARK_PAGE);
  await tab.close();

  // Light holds on a dark device.
  await page.emulateMedia({ colorScheme: "dark" });
  await pickTheme(page, "Light");
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);
  await page.reload();
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);

  // System hands back to the device.
  await pickTheme(page, "System");
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
});

for (const [how, prepare] of [
  ["Dark chosen", (page: Page) => storeTheme(page, "dark")],
  ["System on a dark device", (page: Page) => page.emulateMedia({ colorScheme: "dark" })],
] as const) {
  test(`with ${how}, a reload never shows light, even while the app's own script is held back (spec M3)`, async ({
    page,
  }) => {
    await prepare(page);
    await openDashboard(page);

    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/src\/main\.tsx$/, async (route) => {
      await held;
      await route.continue();
    });
    await page.reload({ waitUntil: "commit" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await colourScheme(page)).toBe("dark");
    await expect(page.locator("#root")).toBeEmpty();

    release();
    await expect(page.getByTestId("revenue-total")).toBeVisible();
  });
}

test('a "dark" stored before this change opens dark, and a "light" one opens light on a dark device (spec M5)', async ({
  page,
}) => {
  await storeTheme(page, "dark");
  await openDashboard(page);
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
  expect(await tickedTheme(page)).toBe("Dark");

  const light = await page.context().newPage();
  await light.emulateMedia({ colorScheme: "dark" });
  await light.addInitScript(() => localStorage.setItem("accountable-theme", "light"));
  await light.goto("/");
  await expect(light.getByTestId("revenue-total")).toBeVisible();
  await expect(body(light)).toHaveCSS("background-color", LIGHT_PAGE);
  expect(await tickedTheme(light)).toBe("Light");
  await light.close();
});

test("charts, dialogs, toasts, the search results and the menu follow the mode (spec M2)", async ({
  page,
}) => {
  await useDarkMode(page);
  await openDashboard(page);
  expect(await colourScheme(page)).toBe("dark");

  // The running total in the dark --sea-green-text, on gridlines in the dark --line.
  await expect(page.locator(".recharts-area-curve")).toHaveCSS("stroke", "rgb(46, 232, 182)");
  await expect(page.locator(".recharts-cartesian-grid-horizontal line").first()).toHaveCSS(
    "stroke",
    "rgb(28, 54, 64)",
  );
  await expect(page.locator(".closed-chart__won .recharts-rectangle").first()).toHaveCSS(
    "fill",
    "rgb(6, 214, 160)",
  );
  await expect(page.locator(".closed-chart__lost .recharts-rectangle").first()).toHaveCSS(
    "fill",
    "rgb(157, 176, 182)",
  );
  const runningTotal = page.getByTestId("running-total-chart");
  await hoverSlowly(page, runningTotal.locator(".recharts-area-dots g").nth(6));
  await expect(runningTotal.locator(".chart-tooltip")).toHaveCSS("background-color", RAISED);

  // Mark done's toast is Sea Mist with Midnight text.
  await page.getByRole("checkbox").first().click();
  const toast = page.locator(".toast").filter({ hasText: "Marked done" });
  await expect(toast).toHaveCSS("background-color", SEA_MIST);
  await expect(toast).toHaveCSS("color", MIDNIGHT);

  // The menu and the search results are lifted on --raised.
  await menuButton(page).click();
  await expect(page.getByRole("menu")).toHaveCSS("background-color", RAISED);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
  const search = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
  await search.fill("a");
  await expect(page.getByRole("listbox", { name: "Search results" })).toHaveCSS(
    "background-color",
    RAISED,
  );
  await search.press("Escape");
  await search.press("Escape");

  await page.goto("/deals");
  const won = page.locator(".badge").filter({ hasText: /^Won$/ }).first();
  await expect(won).toHaveCSS("background-color", SEA_MIST);
  await expect(won).toHaveCSS("color", MIDNIGHT);

  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("dialog", { name: "Add deal" })).toHaveCSS(
    "background-color",
    RAISED,
  );
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Delete Brand audit" }).click();
  await expect(page.getByRole("alertdialog", { name: "Delete Brand audit?" })).toHaveCSS(
    "background-color",
    RAISED,
  );

  // Back to Light, the menu is white again.
  await page.keyboard.press("Escape");
  await pickTheme(page, "Light");
  await menuButton(page).click();
  await expect(page.getByRole("menu")).toHaveCSS("background-color", LIGHT_RAISED);
});

test.describe("signed out", () => {
  test.use({ signedIn: false });

  test("the sign-in screen follows the mode (spec M2)", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
    await page.emulateMedia({ colorScheme: "light" });
    await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);
  });
});

test("the menu's themes still work when the browser won't store them (spec M3)", async ({
  page,
}) => {
  // As in Chrome with site data blocked, where any use of localStorage throws.
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  });
  await page.goto("/");
  const storage = await page.evaluate(() => {
    try {
      return typeof localStorage;
    } catch {
      return "throws";
    }
  });
  expect(storage).toBe("throws");
  // The browser can't keep the session either, so it lasts until the page closes.
  await page.getByRole("button", { name: "Sign in as Alex Morgan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);

  await pickTheme(page, "Dark");
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
  expect(await tickedTheme(page)).toBe("Dark");
  await pickTheme(page, "Light");
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);
  // The fixture fails the test on anything in the console.
});
