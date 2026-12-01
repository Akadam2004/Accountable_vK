import { expect, test } from "./fixtures";
import { formatDate, isoDate, names, RASPBERRY_TEXT, rows } from "./helpers";

test("add a deal with only name, stage and value", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await panel.getByLabel(/^Name/).fill("Data migration");
  await panel.getByLabel(/^Stage/).selectOption({ label: "Proposal" });
  await panel.getByLabel(/^Value/).fill("27,500");
  await panel.getByRole("button", { name: "Save deal" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText("Deal saved", { exact: true })).toBeVisible();

  await page.reload();
  const row = rows(page).filter({ hasText: "Data migration" });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("$27,500");
  await expect(row).toContainText("50%");
});

test("a late deal shows the Late badge and its date in Raspberry, in the table and on its page", async ({
  page,
}) => {
  await page.goto("/deals");
  const lateRows = rows(page).filter({ has: page.getByText("Late", { exact: true }) });
  await expect(lateRows).toHaveCount(3);
  const row = rows(page).filter({ hasText: "Annual contract" });
  const date = row.getByText(formatDate(isoDate(-12)));
  await expect(date).toHaveCSS("color", RASPBERRY_TEXT);

  await page.getByRole("link", { name: "Annual contract" }).click();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByText("Late", { exact: true })).toBeVisible();
  await expect(details.getByText(formatDate(isoDate(-12)))).toHaveCSS("color", RASPBERRY_TEXT);
  await expect(details.getByText("Expected close")).toBeVisible();
});

test("the edit form fills the probability, keeps what's typed over it, and relabels the date for Won", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Edit Claims dashboard" }).click();
  let panel = page.getByRole("dialog", { name: "Edit deal" });
  await panel.getByLabel(/^Stage/).selectOption({ label: "Negotiation" });
  await expect(panel.getByLabel("Probability")).toHaveValue("75");
  await panel.getByLabel("Probability").fill("60");
  await panel.getByRole("button", { name: "Save deal" }).click();
  await expect(panel).toBeHidden();
  await page.reload();
  let row = rows(page).filter({ hasText: "Claims dashboard" });
  await expect(row).toContainText("Negotiation");
  await expect(row).toContainText("60%");

  await page.getByRole("button", { name: "Edit Claims dashboard" }).click();
  panel = page.getByRole("dialog", { name: "Edit deal" });
  await expect(panel.getByLabel("Expected close")).toBeVisible();
  await panel.getByLabel(/^Stage/).selectOption({ label: "Won" });
  await expect(panel.getByLabel("Closed on")).toHaveValue(isoDate());
  await expect(panel.getByLabel("Probability")).toHaveValue("100");
  await panel.getByRole("button", { name: "Save deal" }).click();
  await expect(panel).toBeHidden();
  row = rows(page).filter({ hasText: "Claims dashboard" });
  await expect(row).toContainText("Won");
  await expect(row).toContainText(formatDate(isoDate()));
});

test("the deal page says Expected close while open and Closed on once won", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Project tracking" }).click();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByText("Expected close")).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Edit deal" });
  await panel.getByLabel(/^Stage/).selectOption({ label: "Won" });
  await panel.getByRole("button", { name: "Save deal" }).click();
  await expect(panel).toBeHidden();
  await expect(details.getByText("Closed on")).toBeVisible();
  await expect(details.getByText(formatDate(isoDate()), { exact: true })).toBeVisible();
  await expect(details.getByText("Expected close")).toHaveCount(0);
});

test("the contact picker lists the deal's organization first", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Edit Warehouse rollout" }).click();
  const picker = page.getByRole("dialog", { name: "Edit deal" }).getByLabel("Main contact");
  const groups = await picker
    .locator("optgroup")
    .evaluateAll((g) => g.map((x) => x.getAttribute("label")));
  expect(groups).toEqual(["Northwind Ltd", "Everyone else"]);
  await expect(picker.locator("optgroup").first().locator("option")).toHaveText([
    "Grace Liu",
    "Peter Lang",
  ]);
  await expect(picker).toHaveValue(/\d+/);
  await expect(picker.locator("option:checked")).toHaveText("Grace Liu");
});

test("the deal page shows expected revenue and the timeline with its stage changes", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Compliance module" }).click();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("$78,000");
  await expect(details).toContainText("75%");
  await expect(details).toContainText("$58,500");
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.getByTestId("timeline-entry").first()).toContainText(
    "Moved from Proposal to Negotiation",
  );
  await expect(timeline).toContainText("Moved from New to Qualified");
});

test("delete a deal", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Delete Brand audit" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Delete Brand audit?" });
  await expect(dialog).toContainText(
    "activity also linked to a contact will be kept, with the contact.",
  );
  await dialog.getByRole("button", { name: "Delete deal" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Deal deleted", { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveCount(59);
  expect(await names(page)).not.toContain("Brand audit");
});
