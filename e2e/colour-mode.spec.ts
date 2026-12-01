import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, hoverSlowly, useDarkMode } from "./helpers";

// The token values in spec 4.2 that these tests look for.
const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const RAISED = "rgb(11, 42, 53)";
const SEA_MIST = "rgb(205, 216, 219)";
const MIDNIGHT = "rgb(7, 59, 76)";

const toDark = (page: Page) => page.getByRole("button", { name: "Switch to dark mode" });
const toLight = (page: Page) => page.getByRole("button", { name: "Switch to light mode" });
const body = (page: Page) => page.locator("body");
const colourScheme = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

async function openDashboard(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("revenue-total")).toBeVisible();
}

test("the toggle switches the mode and a reload keeps it", async ({ page }) => {
  await openDashboard(page);
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);

  await toDark(page).click();
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
  await expect(toLight(page)).toBeFocused();

  await page.reload();
  await expect(toLight(page)).toBeVisible();
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);

  await toLight(page).click();
  await page.reload();
  await expect(toDark(page)).toBeVisible();
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);
});

test("the mode carries across pages and tabs", async ({ page }) => {
  await openDashboard(page);
  await toDark(page).click();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Deals" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  await expect(toLight(page)).toBeVisible();
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);

  const tab = await page.context().newPage();
  await tab.goto("/pipeline");
  await expect(toLight(tab)).toBeVisible();
  await expect(body(tab)).toHaveCSS("background-color", DARK_PAGE);
  await tab.close();
});

test("a reload in dark mode never shows light, even before the app's script runs", async ({
  page,
}) => {
  await openDashboard(page);
  await toDark(page).click();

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

test("every page has the toggle at the right of its header row", async ({ page, allowConsole }) => {
  // The missing deal's 404.
  allowConsole(/status of 404/);
  const idOf = async (kind: string, name: string) =>
    (await api(page).get<{ id: number; name: string }[]>(`/${kind}`)).find((r) => r.name === name)!
      .id;
  const pages = [
    ["/", "Dashboard"],
    ["/organizations", "Organizations"],
    ["/contacts", "Contacts"],
    ["/deals", "Deals"],
    ["/pipeline", "Pipeline"],
    [`/organizations/${await idOf("organizations", "Northwind Ltd")}`, "Northwind Ltd"],
    [`/contacts/${await idOf("contacts", "Grace Liu")}`, "Grace Liu"],
    [`/deals/${await idOf("deals", "Annual contract")}`, "Annual contract"],
    ["/deals/999999", "That deal doesn't exist."],
    ["/no-such-page", "Page not found"],
  ];
  for (const [path, title] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(toDark(page), path).toHaveCount(1);
    expect(await placement(toDark(page)), path).toEqual({
      inTheTitlesHeader: true,
      inTheRow: true,
      rightOfEverythingElse: true,
    });
  }
});

/** Where the toggle sits in its page's header. */
function placement(toggle: Locator) {
  return toggle.evaluate((button) => {
    const header = button.closest("header");
    const box = button.getBoundingClientRect();
    const row = header?.getBoundingClientRect();
    const middle = box.top + box.height / 2;
    const others = [...(header?.querySelectorAll("*") ?? [])].filter(
      (el) => !el.contains(button) && !button.contains(el) && el.getClientRects().length > 0,
    );
    return {
      inTheTitlesHeader: Boolean(header?.querySelector("h1")),
      inTheRow: Boolean(row && middle > row.top && middle < row.bottom),
      rightOfEverythingElse: others.every((el) => el.getBoundingClientRect().right <= box.left),
    };
  });
}

test("charts, dialogs and toasts follow the mode", async ({ page }) => {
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
});

test("the toggle still works when the browser won't store the mode", async ({ page }) => {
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

  await toDark(page).click();
  await expect(body(page)).toHaveCSS("background-color", DARK_PAGE);
  await toLight(page).click();
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);
  // The fixture fails the test on anything in the console.
});

test("the device's dark setting is ignored", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openDashboard(page);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  await expect(body(page)).toHaveCSS("background-color", LIGHT_PAGE);
  expect(await colourScheme(page)).toBe("light");
});
