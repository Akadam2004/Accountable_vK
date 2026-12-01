import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, dragTo, formatDate, isoDate, type ApiActivity, type ApiDeal } from "./helpers";

type Recorded = {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
  created_by_name: string | null;
  updated_by_name: string | null;
  version: number;
};

/** "Added by Alex Morgan, 12 Mar 2026", as a record page says it (spec 4.7). */
const added = (r: Recorded) =>
  `Added by ${r.created_by_name}, ${formatDate(r.created_at.slice(0, 10))}`;
const lastChanged = (r: Recorded) =>
  `Last changed by ${r.updated_by_name}, ${formatDate(r.updated_at.slice(0, 10))}`;

const details = (page: Page) => page.getByRole("region", { name: "Details" });

for (const kind of ["organizations", "contacts", "deals"]) {
  test(`${kind} pages show who added each sample record and who last changed it (spec R5)`, async ({
    page,
  }) => {
    const records = await api(page).get<Recorded[]>(`/${kind}`);
    const changed = records.find((r) => r.version > 1)!;
    const unchanged = records.find((r) => r.version === 1)!;

    await page.goto(`/${kind}/${changed.id}`);
    await expect(details(page)).toContainText(added(changed));
    await expect(details(page)).toContainText(lastChanged(changed));

    await page.goto(`/${kind}/${unchanged.id}`);
    await expect(details(page)).toContainText(added(unchanged));
    await expect(details(page)).not.toContainText("Last changed");
  });
}

test("a record added here shows Alex Morgan as who added it, then as who changed it (spec U7)", async ({
  page,
}) => {
  const today = formatDate(isoDate());
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const form = page.getByRole("dialog", { name: "Add organization" });
  await form.getByLabel(/^Name/).fill("Pembroke Studios");
  await form.getByRole("button", { name: "Save organization" }).click();
  await expect(form).toBeHidden();

  await page.getByRole("link", { name: "Pembroke Studios" }).click();
  await expect(details(page)).toContainText(`Added by Alex Morgan, ${today}`);
  await expect(details(page)).not.toContainText("Last changed");

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await edit.getByLabel("Industry").fill("Media");
  await edit.getByRole("button", { name: "Save organization" }).click();
  await expect(edit).toBeHidden();
  await expect(details(page)).toContainText(`Last changed by Alex Morgan, ${today}`);
});

test("timeline entries, follow-ups and recent activity show who added them (spec R4, D6, D7)", async ({
  page,
}) => {
  const activities = await api(page).get<(ApiActivity & Recorded)[]>("/activities");
  await page.goto("/");
  // The newest activity heads the dashboard's recent activity.
  await expect(page.getByTestId("recent-item").first()).toContainText(
    `${activities[0].created_by_name}`,
  );
  const dashboard = await api(page).get<{ follow_ups: { overdue: Recorded[] } }>("/dashboard");
  await expect(page.getByTestId("follow-up").first()).toContainText(
    `${dashboard.follow_ups.overdue[0].created_by_name}`,
  );

  const onContact = activities.find((a) => a.contact_id !== null)!;
  const timeline = await api(page).get<Recorded[]>(
    `/activities?contact_id=${onContact.contact_id}`,
  );
  await page.goto(`/contacts/${onContact.contact_id}`);
  await expect(page.getByTestId("timeline-entry").first()).toContainText(
    `${timeline[0].created_by_name}`,
  );
});

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);

/** A column's deal ids from the API, top to bottom. */
async function columnIds(page: Page, stage: string): Promise<number[]> {
  const deals = await api(page).get<(ApiDeal & { position: number })[]>("/deals");
  return deals
    .filter((d) => d.stage === stage)
    .sort((a, b) => a.position - b.position)
    .map((d) => d.id);
}

test("a move made on an out-of-date board lands after the card it was dropped below, and adds a stage change by Alex Morgan (spec P6, 2.2.4, 2.2.5)", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await expect(column(page, "negotiation").getByTestId("deal-card").first()).toBeVisible();
  const deals = await api(page).get<ApiDeal[]>("/deals");
  const shown = await columnIds(page, "negotiation");
  const dragged = deals.find((d) => d.stage === "new")!;

  // Someone else moves a Proposal deal to the top of Negotiation. This board doesn't know.
  const elsewhere = deals.find((d) => d.stage === "proposal")!;
  await api(page).post(`/deals/${elsewhere.id}/move`, { stage: "negotiation", after_id: null });

  // Dropped below the last card this board shows in Negotiation.
  const target = column(page, "negotiation");
  const box = await target.boundingBox();
  const card = column(page, "new").getByRole("button", { name: new RegExp(`^${dragged.name}`) });
  await dragTo(page, card, target, { offsetY: box!.height - 30 });

  await expect
    .poll(() => columnIds(page, "negotiation"))
    .toEqual([elsewhere.id, ...shown, dragged.id]);

  await page.goto(`/deals/${dragged.id}`);
  const entry = page.getByTestId("timeline-entry").first();
  await expect(entry).toContainText("Moved from New to Negotiation");
  await expect(entry).toContainText("Alex Morgan");
});

test.describe("with the same deal open in two tabs (spec 2.1h, C26)", () => {
  async function openEditForm(page: Page, id: number) {
    await page.goto(`/deals/${id}`);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    return page.getByRole("dialog", { name: "Edit deal" });
  }

  test("a save in one tab is refused in the other, and Reload brings in the change", async ({
    page,
    context,
    allowConsole,
  }) => {
    allowConsole(/status of 409/);
    const deal = (await api(page).get<ApiDeal[]>("/deals")).find((d) => d.stage === "proposal")!;
    const here = await openEditForm(page, deal.id);

    const otherTab = await context.newPage();
    const there = await openEditForm(otherTab, deal.id);
    await there.getByLabel(/^Value/).fill("77000");
    await there.getByRole("button", { name: "Save deal" }).click();
    await expect(there).toBeHidden();

    await here.getByLabel(/^Name/).fill("Renamed here");
    await here.getByRole("button", { name: "Save deal" }).click();
    await expect(here.getByRole("alert")).toContainText(
      "Alex Morgan changed this deal after you opened it. Reload to see their changes, then make yours again.",
    );
    await expect(here).toBeVisible();

    await here.getByRole("button", { name: "Reload" }).click();
    await expect(here.getByLabel(/^Value/)).toHaveValue("77000");
    await expect(here.getByLabel(/^Name/)).toHaveValue(deal.name);
    await here.getByLabel(/^Name/).fill("Renamed here");
    await here.getByRole("button", { name: "Save deal" }).click();
    await expect(here).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Renamed here" })).toBeVisible();
  });

  test("a delete in one tab makes the other tab's save say the deal has been deleted", async ({
    page,
    context,
    allowConsole,
  }) => {
    allowConsole(/status of 404/);
    const deal = (await api(page).get<ApiDeal[]>("/deals")).find((d) => d.stage === "proposal")!;
    const here = await openEditForm(page, deal.id);

    const otherTab = await context.newPage();
    await otherTab.goto(`/deals/${deal.id}`);
    await otherTab.getByRole("button", { name: "Delete", exact: true }).click();
    await otherTab.getByRole("button", { name: "Delete deal" }).click();
    await expect(otherTab.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();

    await here.getByLabel(/^Value/).fill("1000");
    await here.getByRole("button", { name: "Save deal" }).click();
    await expect(here.getByRole("alert")).toHaveText("This deal has been deleted.");
  });
});
