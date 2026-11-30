import { expect, test } from "./fixtures";
import { isoDate } from "./helpers";

test("log a call with a follow-up on a contact", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Peter Lang" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();

  const form = page.getByRole("form", { name: "Log activity" });
  await expect(form.getByLabel("Contact").locator("option:checked")).toHaveText("Peter Lang");
  await expect(form.getByRole("radio", { name: "Call" })).toHaveAttribute("aria-checked", "true");
  await form.getByLabel(/^Description/).fill("Agreed the scanner trial for January.");
  await form.getByLabel("Follow-up date").fill(isoDate(3));
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form).toBeHidden();

  const entries = page.getByRole("list", { name: "Timeline" }).getByTestId("timeline-entry");
  await expect(entries.first()).toContainText("Agreed the scanner trial for January.");
  await expect(entries.first()).toContainText("Follow up in 3 days");

  await page.reload();
  await expect(entries.first()).toContainText("Agreed the scanner trial for January.");

  // It shows under Coming up on the dashboard, and Mark done there ticks it on the timeline.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Dashboard" })
    .click();
  const comingUp = page.getByRole("region", { name: "Coming up" });
  await expect(comingUp).toContainText("Agreed the scanner trial for January.");
  await comingUp
    .getByRole("checkbox", { name: "Mark done: Agreed the scanner trial for January." })
    .click();
  const followUps = page.getByRole("complementary", { name: "Follow-ups" });
  await expect(followUps.getByText("Agreed the scanner trial for January.")).toHaveCount(0);

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Peter Lang" })).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Mark done: Agreed the scanner trial for January." }),
  ).toBeChecked();
});

test("an activity logged from a deal is linked to the deal and its main contact", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Field service app" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const form = page.getByRole("form", { name: "Log activity" });
  await expect(form.getByLabel("Deal").locator("option:checked")).toHaveText("Field service app");
  await expect(form.getByLabel("Contact").locator("option:checked")).toHaveText("Arjun Mehta");
  await form.getByRole("radio", { name: "Note" }).click();
  await form.getByLabel(/^Description/).fill("Single sign-on is now in scope.");
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form).toBeHidden();
  await expect(
    page.getByRole("list", { name: "Timeline" }).getByTestId("timeline-entry").first(),
  ).toContainText("Single sign-on is now in scope.");

  await page.getByRole("link", { name: "Arjun Mehta" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Arjun Mehta" })).toBeVisible();
  const first = page.getByRole("list", { name: "Timeline" }).getByTestId("timeline-entry").first();
  await expect(first).toContainText("Single sign-on is now in scope.");
  await expect(first.getByRole("link", { name: "Field service app" })).toBeVisible();
});

test("clearing both links shows the error", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Peter Lang" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByLabel(/^Description/).fill("Floating note");
  await form.getByLabel("Contact").selectOption({ label: "No contact" });
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form.getByText("Link the activity to a contact, a deal or both.")).toBeVisible();
});

test("edit and delete an activity", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Laura Kim" }).click();
  const entries = page.getByRole("list", { name: "Timeline" }).getByTestId("timeline-entry");
  await expect(entries).toHaveCount(1);

  await entries
    .first()
    .getByRole("button", { name: /^Edit email/ })
    .click();
  const form = page.getByRole("form", { name: "Edit activity" });
  await expect(form.getByLabel(/^Description/)).toHaveValue(
    "Laura asked about patient reminder features.",
  );
  await form
    .getByLabel(/^Description/)
    .fill("Laura asked about patient reminders and online booking.");
  await form.getByRole("button", { name: "Save activity" }).click();
  await expect(form).toBeHidden();
  await expect(entries.first()).toContainText(
    "Laura asked about patient reminders and online booking.",
  );

  await entries
    .first()
    .getByRole("button", { name: /^Delete email/ })
    .click();
  const dialog = page.getByRole("alertdialog", { name: "Delete this email?" });
  await expect(dialog).toContainText("This can't be undone.");
  await dialog.getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("Activity deleted", { exact: true })).toBeVisible();
  await expect(entries).toHaveCount(0);
  await expect(page.getByText("No activity yet. Log a call, email or note.")).toBeVisible();
});

test("a stage-change entry has no Edit or Delete", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Compliance module" }).click();
  const stageChange = page
    .getByRole("list", { name: "Timeline" })
    .getByTestId("timeline-entry")
    .filter({ hasText: "Moved from Proposal to Negotiation" });
  await expect(stageChange).toHaveCount(1);
  await expect(stageChange.getByRole("button")).toHaveCount(0);
});

test("done checkboxes work", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Compliance module" }).click();
  const box = page.getByRole("checkbox", { name: "Mark done: Book the onsite visit" });
  await expect(box).not.toBeChecked();
  // It ticks once the change is saved (spec N4), so click and wait rather than check().
  await box.click();
  await expect(box).toBeChecked();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Mark done: Book the onsite visit" }),
  ).toBeChecked();
});
