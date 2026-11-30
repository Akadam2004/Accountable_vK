import { expect, test } from "./fixtures";
import { names, rows } from "./helpers";

test("the status filter combines with the search and stays after a reload", async ({ page }) => {
  await page.goto("/contacts");
  await expect(rows(page)).toHaveCount(40);
  const status = page.getByRole("radiogroup", { name: "Status" });
  await status.getByRole("radio", { name: "Customer" }).click();
  await expect(rows(page)).toHaveCount(14);
  for (const badge of await page.locator("table tbody td:nth-of-type(5)").allTextContents()) {
    expect(badge).toBe("Customer");
  }

  await page.getByRole("searchbox", { name: "Search contacts" }).fill("summit");
  await expect.poll(() => names(page)).toEqual(["Priya Nair"]);

  await page.reload();
  await expect(
    page.getByRole("radiogroup", { name: "Status" }).getByRole("radio", { name: "Customer" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => names(page)).toEqual(["Priya Nair"]);

  await page
    .getByRole("radiogroup", { name: "Status" })
    .getByRole("radio", { name: "All" })
    .click();
  await expect.poll(() => names(page)).toEqual(["Priya Nair", "Victoria Hale"]);
});

test("a sample contact with no organization shows none", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("Elena");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("No organization");
});

test("add a lead and a customer", async ({ page }) => {
  await page.goto("/contacts");
  for (const [name, status] of [
    ["Olu Bakare", "Lead"],
    ["Ines Carvalho", "Customer"],
  ]) {
    await page.getByRole("button", { name: "Add contact" }).click();
    const panel = page.getByRole("dialog", { name: "Add contact" });
    await panel.getByLabel(/^Name/).fill(name);
    await panel.getByLabel("Organization").selectOption({ label: "Kestrel Energy" });
    await panel.getByLabel("Email").fill(`${name.split(" ")[0].toLowerCase()}@kestrelenergy.com`);
    await panel.getByLabel("Status").selectOption({ label: status });
    await panel.getByRole("button", { name: "Save contact" }).click();
    await expect(panel).toBeHidden();
  }
  await expect(rows(page)).toHaveCount(42);
  await page.reload();
  await expect(rows(page).filter({ hasText: "Olu Bakare" })).toContainText("Lead");
  await expect(rows(page).filter({ hasText: "Ines Carvalho" })).toContainText("Customer");
  await expect(rows(page).filter({ hasText: "Ines Carvalho" })).toContainText("Kestrel Energy");
});

test("a bad email is refused under its field", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await panel.getByLabel(/^Name/).fill("Olu Bakare");
  await panel.getByLabel("Email").fill("olu@");
  await panel.getByRole("button", { name: "Save contact" }).click();
  await expect(panel.getByText("Enter an email address like name@company.com.")).toBeVisible();
});

test("edit a status", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Edit Laura Kim" }).click();
  const panel = page.getByRole("dialog", { name: "Edit contact" });
  await expect(panel.getByLabel("Status")).toHaveValue("lead");
  await panel.getByLabel("Status").selectOption({ label: "Qualified" });
  await panel.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByText("Contact saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(rows(page).filter({ hasText: "Laura Kim" })).toContainText("Qualified");
});

test("the contact page shows its organization, its deals and its timeline", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Grace Liu" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Grace Liu" })).toBeVisible();

  const organization = page.getByRole("link", { name: "Northwind Ltd" });
  await expect(organization).toHaveAttribute("href", /\/organizations\/\d+$/);
  await expect(page.getByRole("table", { name: "Deals" }).getByRole("link")).toHaveText([
    "Warehouse rollout",
    "Pilot",
    "Barcode labels",
  ]);
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.getByTestId("timeline-entry").first()).toContainText(
    "Talked through the rollout timeline. Grace wants to start in January.",
  );

  await organization.click();
  await expect(page.getByRole("heading", { level: 1, name: "Northwind Ltd" })).toBeVisible();
});

test("delete a contact: the dialog's counts, and its deals keep going with no main contact", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Ben Carter" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  let dialog = page.getByRole("alertdialog", { name: "Delete Ben Carter?" });
  await expect(dialog).toContainText("Its 1 activity will be deleted.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  await page.goto("/contacts");
  await page.getByRole("button", { name: "Delete Grace Liu" }).click();
  dialog = page.getByRole("alertdialog", { name: "Delete Grace Liu?" });
  await expect(dialog).toContainText("Its 3 deals will be kept, with no main contact.");
  await expect(dialog).toContainText("also linked to a deal will be kept, with the deal.");
  await dialog.getByRole("button", { name: "Delete contact" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Contact deleted", { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveCount(39);

  await page.goto("/deals");
  await page.getByRole("searchbox", { name: "Search deals" }).fill("Warehouse rollout");
  await expect(rows(page).first()).toContainText("None");
  await page.getByRole("link", { name: "Warehouse rollout" }).click();
  await expect(page.getByText("No main contact")).toBeVisible();
});
