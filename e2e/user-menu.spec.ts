import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, menuButton, useDarkMode } from "./helpers";

const menu = (page: Page) => page.getByRole("menu");
const signInHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "Sign in" });

async function openDashboard(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("revenue-total")).toBeVisible();
}

test('the button shows "AM", and the menu holds the name, email, theme choices and Sign out (spec U9)', async ({
  page,
}) => {
  const me = await api(page).get<{ name: string; email: string; initials: string }>("/me");
  await openDashboard(page);
  await expect(menuButton(page)).toHaveText(me.initials);
  await expect(menuButton(page)).toHaveText("AM");

  await menuButton(page).click();
  await expect(menu(page)).toContainText(me.name);
  await expect(menu(page)).toContainText(me.email);
  await expect(menu(page)).toContainText("Theme");
  await expect(menu(page).getByRole("menuitemradio")).toHaveText(["Light", "Dark", "System"]);
  await expect(menu(page).getByRole("menuitem", { name: "Sign out" })).toBeVisible();
});

test("it works with only the keyboard, and Escape gives the focus back to the button (spec U9, N6)", async ({
  page,
}) => {
  await openDashboard(page);
  while (!(await menuButton(page).evaluate((el) => el === document.activeElement))) {
    await page.keyboard.press("Tab");
  }
  await expect(page.getByRole("tooltip")).toHaveText("Menu for Alex Morgan");

  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole("menuitemradio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page).getByRole("menuitemradio", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(menu(page)).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(menuButton(page)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();

  // Sign out is the last item, reached from the bottom up, and Enter picks it.
  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("End");
  await expect(menu(page).getByRole("menuitem", { name: "Sign out" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(signInHeading(page)).toBeVisible();
});

test("with the mouse, a row shows its highlight without the focus ring, and a theme picked leaves no tooltip open (spec 4.5)", async ({
  page,
}) => {
  await openDashboard(page);
  await menuButton(page).click();
  const dark = menu(page).getByRole("menuitemradio", { name: "Dark" });
  await dark.hover();
  await expect(dark).toHaveAttribute("data-highlighted", "");
  await expect(dark).toHaveCSS("outline-style", "none");

  await dark.click();
  await expect(menu(page)).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(menuButton(page)).not.toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("signing out shows the sign-in screen with no records on screen, another tab follows at once, and a reload stays signed out (spec U4)", async ({
  page,
  context,
}) => {
  const [deal] = await api(page).get<{ name: string }[]>("/deals");
  await page.goto("/deals");
  await expect(page.getByRole("link", { name: deal.name, exact: true })).toBeVisible();
  const otherTab = await context.newPage();
  await otherTab.goto("/pipeline");
  await expect(otherTab.getByTestId("deal-card").first()).toBeVisible();

  await menuButton(page).click();
  await menu(page).getByRole("menuitem", { name: "Sign out" }).click();

  await expect(signInHeading(page)).toBeVisible();
  await expect(page.getByText(deal.name)).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(page.getByTestId("top-bar")).toHaveCount(0);

  await expect(signInHeading(otherTab)).toBeVisible();
  await expect(otherTab.getByTestId("deal-card")).toHaveCount(0);

  await page.reload();
  await expect(signInHeading(page)).toBeVisible();
  await expect(page.getByText(deal.name)).toHaveCount(0);
});

for (const mode of ["light", "dark"]) {
  test(`axe finds no problems with the menu open in ${mode} mode (spec M2)`, async ({ page }) => {
    if (mode === "dark") await useDarkMode(page);
    await openDashboard(page);
    await menuButton(page).click();
    await expect(menu(page).getByRole("menuitemradio", { checked: true })).toBeVisible();
    const found = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(found.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}
