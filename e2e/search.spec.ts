import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, useDarkMode } from "./helpers";

type Found = { total: number; results: { id: number; name: string }[] };
type SearchResults = { organizations: Found; contacts: Found; deals: Found };

const box = (page: Page) =>
  page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
/** The line the panel shows, which the live region also announces (S4, S5). */
const noMatches = (page: Page, text: string) =>
  page
    .getByRole("paragraph")
    .filter({ hasText: `No organizations, contacts or deals match "${text}".` });
const results = (page: Page) => page.getByRole("listbox", { name: "Search results" });

/** An option's name starts with the record's name, then has what tells it apart (S3). */
const startsWith = (name: string) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);

/** Part of a name from its middle, in the other case, so the match ignores both (spec S1). */
const partOf = (name: string) => name.slice(1, 5).toUpperCase();

for (const kind of ["organizations", "contacts", "deals"] as const) {
  test(`finds one of the ${kind} by part of its name in any case, and opening it goes to its page and clears the box (spec S1, S5)`, async ({
    page,
  }) => {
    const [record] = await api(page).get<{ id: number; name: string }[]>(`/${kind}`);
    await page.goto("/");
    await box(page).fill(partOf(record.name));
    const option = results(page).getByRole("option", { name: startsWith(record.name) });
    await option.click();

    await expect(page).toHaveURL(`/${kind}/${record.id}`);
    await expect(page.getByRole("heading", { level: 1, name: record.name })).toBeVisible();
    await expect(box(page)).toHaveValue("");
    await expect(results(page)).toBeHidden();
  });
}

/** A letter that more than 5 contacts' names have in them, from the API. */
async function busyLetter(page: Page): Promise<string> {
  for (const letter of "aeinorst") {
    const found = await api(page).get<SearchResults>(`/search?q=${letter}`);
    if (found.contacts.total > 5) return letter;
  }
  throw new Error("No letter matches more than 5 contacts.");
}

test('"Show all in Contacts" opens Contacts with its search set (spec S2, T6)', async ({
  page,
}) => {
  const letter = await busyLetter(page);
  await page.goto("/deals");
  await box(page).fill(letter);
  await results(page).getByRole("option", { name: "Show all in Contacts" }).click();

  await expect(page).toHaveURL(`/contacts?q=${letter}`);
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search contacts" })).toHaveValue(letter);
  await expect(box(page)).toHaveValue("");
});

test("works with only the keyboard (spec S5)", async ({ page }) => {
  const letter = await busyLetter(page);
  const found = await api(page).get<SearchResults>(`/search?q=${letter}`);
  const [firstContact] = found.contacts.results;
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

  while (!(await box(page).evaluate((el) => el === document.activeElement))) {
    await page.keyboard.press("Tab");
  }
  await page.keyboard.type(letter);
  await expect(results(page)).toBeVisible();

  // Escape closes the results, then clears the box. Down opens them again.
  await page.keyboard.press("Escape");
  await expect(results(page)).toBeHidden();
  await expect(box(page)).toHaveValue(letter);
  await page.keyboard.press("ArrowDown");
  await expect(results(page)).toBeVisible();

  // Down past the organizations reaches the first contact.
  const rows = found.organizations.results.length + (found.organizations.total > 5 ? 1 : 0);
  for (let i = 0; i <= rows; i++) await page.keyboard.press("ArrowDown");
  const highlighted = results(page).getByRole("option", { selected: true });
  await expect(highlighted).toHaveText(startsWith(firstContact.name));
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  await expect(highlighted).toHaveText(startsWith(firstContact.name));
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(`/contacts/${firstContact.id}`);
  await expect(page.getByRole("heading", { level: 1, name: firstContact.name })).toBeVisible();
  await expect(box(page)).toHaveValue("");
  await expect(box(page)).toBeFocused();

  await page.keyboard.type("zz");
  await expect(noMatches(page, "zz")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(box(page)).toHaveValue("");
});

test("says when nothing matches (spec S4)", async ({ page }) => {
  await page.goto("/organizations");
  await box(page).fill("zeta");
  await expect(noMatches(page, "zeta")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    'No organizations, contacts or deals match "zeta".',
  );
  // A click anywhere else closes the results. The panel lies over the header row, so the
  // click lands on the sidebar.
  await page.getByTestId("today").click();
  await expect(noMatches(page, "zeta")).toBeHidden();
});

// The panel is `--raised`, which differs between the modes (spec C16).
for (const [mode, raised] of [
  ["light", "rgb(255, 255, 255)"],
  ["dark", "rgb(11, 42, 53)"],
] as const) {
  test(`the results follow ${mode} mode, and axe finds no problems with them open (spec M2, 4.6)`, async ({
    page,
  }) => {
    if (mode === "dark") await useDarkMode(page);
    const letter = await busyLetter(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await box(page).fill(letter);
    await box(page).press("ArrowDown");
    await expect(results(page).getByRole("option", { selected: true })).toBeVisible();
    await expect(results(page)).toHaveCSS("background-color", raised);
    await expect(results(page).getByRole("option", { name: "Show all in Contacts" })).toBeVisible();

    const found = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(found.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}
