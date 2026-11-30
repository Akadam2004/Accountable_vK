import { expect, test } from "./fixtures";
import { names, rows } from "./helpers";

test("add an organization, find it, and it's still there after a reload", async ({ page }) => {
  await page.goto("/organizations");
  await expect(rows(page)).toHaveCount(20);
  await page.getByRole("button", { name: "Add organization" }).click();

  const panel = page.getByRole("dialog", { name: "Add organization" });
  await expect(panel.getByLabel(/^Name/)).toBeFocused();
  // Its industry field suggests the industries already in use.
  const industries = await panel
    .locator("#organization-industries option")
    .evaluateAll((options) => options.map((o) => o.getAttribute("value")));
  expect(industries).toEqual(
    expect.arrayContaining(["Healthcare", "Logistics", "Retail", "Wholesale"]),
  );

  await panel.getByLabel(/^Name/).fill("Zephyr Analytics");
  await panel.getByLabel("Industry").fill("Software");
  await panel.getByLabel("Website").fill("zephyr.io");
  await panel.getByRole("button", { name: "Save organization" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText("Organization saved", { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveCount(21);

  // Found by part of its name, in a different case.
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("ZEPHYR");
  await expect.poll(() => names(page)).toEqual(["Zephyr Analytics"]);
  await expect(page.getByText("1 of 21 organizations")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search organizations" })).toHaveValue("ZEPHYR");
  await expect.poll(() => names(page)).toEqual(["Zephyr Analytics"]);
});

test("a blank name shows its error", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByRole("button", { name: "Save organization" }).click();
  await expect(panel.getByText("Name is required.")).toBeVisible();
  await expect(panel.getByLabel(/^Name/)).toHaveAttribute("aria-invalid", "true");
});

test("sort by name and by open value, both ways, and the sort stays after a reload", async ({
  page,
}) => {
  await page.goto("/organizations");
  const nameHeading = page.getByRole("columnheader", { name: "Name" });
  await nameHeading.getByRole("button").click();
  await expect(nameHeading).toHaveAttribute("aria-sort", "ascending");
  expect((await names(page))[0]).toBe("Alder & Finch");
  await nameHeading.getByRole("button").click();
  await expect(nameHeading).toHaveAttribute("aria-sort", "descending");
  expect((await names(page))[0]).toBe("Westbrook Council");

  const valueHeading = page.getByRole("columnheader", { name: "Open value" });
  await valueHeading.getByRole("button").click();
  await expect(valueHeading).toHaveAttribute("aria-sort", "ascending");
  const ascending = await page.locator("table tbody tr td:nth-of-type(5)").allTextContents();
  const values = ascending.map((v) => Number(v.replace(/[$,]/g, "")));
  expect(values).toEqual([...values].sort((a, b) => a - b));

  await valueHeading.getByRole("button").click();
  await expect(valueHeading).toHaveAttribute("aria-sort", "descending");
  expect((await names(page))[0]).toBe("Summit Health Group");

  await page.reload();
  await expect(page.getByRole("columnheader", { name: "Open value" })).toHaveAttribute(
    "aria-sort",
    "descending",
  );
  expect((await names(page))[0]).toBe("Summit Health Group");
  expect(page.url()).toContain("sort=open_value");
});

test("clicking its name opens its page, which shows its contacts and deals", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Ltd" }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Northwind Ltd" })).toBeVisible();

  const contacts = page.getByRole("table", { name: "Contacts" });
  await expect(contacts.getByRole("link")).toHaveText(["Grace Liu", "Peter Lang"]);
  const deals = page.getByRole("table", { name: "Deals" });
  await expect(deals.getByRole("link")).toHaveText([
    "Warehouse rollout",
    "Pilot",
    "Barcode labels",
  ]);
});

test("edit it and see the change", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Edit Northwind Ltd" }).click();
  const panel = page.getByRole("dialog", { name: "Edit organization" });
  await expect(panel.getByLabel(/^Name/)).toHaveValue("Northwind Ltd");
  await panel.getByLabel("Industry").fill("Distribution");
  await panel.getByRole("button", { name: "Save organization" }).click();
  await expect(panel).toBeHidden();
  const row = rows(page).filter({ hasText: "Northwind Ltd" });
  await expect(row).toContainText("Distribution");
  // Focus goes back to the button that opened the form.
  await expect(page.getByRole("button", { name: "Edit Northwind Ltd" })).toBeFocused();

  await page.reload();
  await expect(rows(page).filter({ hasText: "Northwind Ltd" })).toContainText("Distribution");
});

test("add a contact from its page, already linked", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Ltd" }).click();
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await expect(panel.getByLabel("Organization")).toHaveValue(/\d+/);
  await expect(panel.getByLabel("Organization").locator("option:checked")).toHaveText(
    "Northwind Ltd",
  );
  await panel.getByLabel(/^Name/).fill("Hana Ito");
  await panel.getByRole("button", { name: "Save contact" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("table", { name: "Contacts" }).getByRole("link")).toHaveText([
    "Grace Liu",
    "Hana Ito",
    "Peter Lang",
  ]);
});

test("delete it: the dialog gives the counts, and its contacts are left with no organization", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Ltd" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();

  const dialog = page.getByRole("alertdialog", { name: "Delete Northwind Ltd?" });
  await expect(dialog).toContainText(
    "Its 2 contacts and 3 deals will be kept, with no organization.",
  );
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Delete organization" }).click();

  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByText("Organization deleted", { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveCount(19);

  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("Grace Liu");
  await expect(rows(page).first()).toContainText("No organization");
});
