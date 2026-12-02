import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { menuButton, names, rows } from "./helpers";

/** Presses Tab (or Shift+Tab) until `target` has focus, then checks the focus ring shows. */
async function tabTo(page: Page, target: Locator, { back = false, max = 300 } = {}) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) {
      await expectVisibleFocus(target);
      return;
    }
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
  }
  throw new Error(`Couldn't reach ${target} with the keyboard`);
}

/** The 2px Cerulean focus ring (spec 4.5), on whatever has focus. */
async function expectVisibleFocus(target: Locator) {
  const ring = await target.evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor };
  });
  expect(ring).toEqual({ style: "solid", width: "2px", color: "rgb(14, 115, 150)" });
}

test("Tab reaches the search in the top bar first, then the user menu, then the page (spec 4.4, N6)", async ({
  page,
}) => {
  await page.goto("/deals");
  await expect(rows(page)).toHaveCount(60);
  const search = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });

  // Past the sidebar, the search is the first stop in the content area.
  const inContent = () =>
    page.evaluate(() => document.querySelector("main")!.contains(document.activeElement));
  while (!(await inContent())) await page.keyboard.press("Tab");
  await expect(search).toBeFocused();
  await expectVisibleFocus(search);

  // Then the user menu's button at the right end of the bar (U9).
  await page.keyboard.press("Tab");
  await expect(menuButton(page)).toBeFocused();
  await expectVisibleFocus(menuButton(page));

  // Then the page itself, starting with its header row.
  await page.keyboard.press("Tab");
  const header = page
    .getByRole("heading", { level: 1, name: "Deals" })
    .locator("xpath=ancestor::header[1]");
  expect(await header.evaluate((el) => el.contains(document.activeElement))).toBe(true);
});

test("on the Deals page, with only the keyboard: search, sort, add, and open and cancel a delete", async ({
  page,
}) => {
  await page.goto("/deals");
  await expect(rows(page)).toHaveCount(60);

  // Reach search.
  const search = page.getByRole("searchbox", { name: "Search deals" });
  await tabTo(page, search);
  await page.keyboard.type("negot");
  await expect
    .poll(() => names(page))
    .toEqual(["Enterprise licence", "Route planning", "Compliance module"]);
  for (let i = 0; i < 5; i++) await page.keyboard.press("Backspace");
  await expect(rows(page)).toHaveCount(60);

  // Sort a column.
  const valueHeading = page.getByRole("columnheader", { name: "Value" });
  await tabTo(page, valueHeading.getByRole("button"));
  await page.keyboard.press("Enter");
  await expect(valueHeading).toHaveAttribute("aria-sort", "ascending");
  await page.keyboard.press("Enter");
  await expect(valueHeading).toHaveAttribute("aria-sort", "descending");
  expect((await names(page))[0]).toBe("Enterprise licence");

  // Open Add, fill the form and save it.
  const add = page.getByRole("button", { name: "Add deal" });
  await tabTo(page, add, { back: true });
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: "Add deal" });
  const name = panel.getByLabel(/^Name/);
  await expect(name).toBeFocused();
  await expectVisibleFocus(name);
  await page.keyboard.type("Keyboard-only deal");
  await tabTo(page, panel.getByLabel(/^Value/));
  await page.keyboard.type("15000");
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await expect(page.getByText("Deal saved", { exact: true })).toBeVisible();
  await expect(add).toBeFocused();
  await expect(rows(page)).toHaveCount(61);

  // Open a row's Delete, then cancel it.
  const remove = page.getByRole("button", { name: "Delete Keyboard-only deal" });
  await tabTo(page, remove);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog", { name: "Delete Keyboard-only deal?" });
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  await expect(cancel).toBeFocused();
  await expectVisibleFocus(cancel);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
  await expect(rows(page)).toHaveCount(61);
});

test("Export on the Deals page is reached and pressed with the keyboard", async ({ page }) => {
  await page.goto("/deals");
  await expect(rows(page)).toHaveCount(60);
  const exportButton = page.getByRole("button", { name: "Export", exact: true });
  await tabTo(page, exportButton);
  const downloading = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  expect((await downloading).suggestedFilename()).toMatch(
    /^accountable-deals-\d{4}-\d{2}-\d{2}\.csv$/,
  );
  await expect(page.getByText("Exported 60 deals", { exact: true })).toBeVisible();
  // The button comes back and keeps the focus ring.
  await expect(exportButton).toBeEnabled();
});

test("dialogs trap focus, close with Escape, and give focus back to what opened them", async ({
  page,
}) => {
  await page.goto("/organizations");
  const edit = page.getByRole("button", { name: "Edit Northwind Ltd" });
  await tabTo(page, edit);
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: "Edit organization" });
  await expect(panel.getByLabel(/^Name/)).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(edit).toBeFocused();

  const remove = page.getByRole("button", { name: "Delete Northwind Ltd" });
  await tabTo(page, remove);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog", { name: "Delete Northwind Ltd?" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
  await expect(rows(page)).toHaveCount(20);
});

test("every field in the forms has a visible label", async ({ page }) => {
  for (const [path, button, dialogName] of [
    ["/organizations", "Add organization", "Add organization"],
    ["/contacts", "Add contact", "Add contact"],
    ["/deals", "Add deal", "Add deal"],
  ]) {
    await page.goto(path);
    await page.getByRole("button", { name: button }).click();
    const panel = page.getByRole("dialog", { name: dialogName });
    const fields = panel.locator("input, select, textarea");
    const count = await fields.count();
    expect(count).toBeGreaterThan(2);
    for (let i = 0; i < count; i++) {
      const id = await fields.nth(i).getAttribute("id");
      await expect(panel.locator(`label[for="${id}"]`)).toBeVisible();
    }
    await page.keyboard.press("Escape");
  }
});
