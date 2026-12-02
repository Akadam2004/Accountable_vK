import { readFile } from "node:fs/promises";
import type { Download, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, isoDate, menuButton, names, rows } from "./helpers";

/** The team's date, as the API names files with it (spec C23). */
async function teamToday(page: Page): Promise<string> {
  const { time_zone } = await api(page).get<{ time_zone: string | null }>("/me");
  return time_zone
    ? new Intl.DateTimeFormat("en-CA", { timeZone: time_zone }).format(new Date())
    : isoDate();
}

/** What the file holds, row by row, with quoted values read as the spreadsheet would. */
async function csvRows(download: Download): Promise<string[][]> {
  const text = (await readFile((await download.path())!, "utf8")).replace(/^\u{FEFF}/u, "");
  const table: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const row = table[table.length - 1];
    if (quoted) {
      if (char !== '"') row[row.length - 1] += char;
      else if (text[i + 1] === '"') row[row.length - 1] += text[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") row.push("");
    else if (char === "\r") {
      i++;
      table.push([""]);
    } else row[row.length - 1] += char;
  }
  return table.filter((row) => row.length > 1 || row[0] !== "");
}

/** Presses Export and returns the file it downloads. */
async function pressExport(page: Page): Promise<Download> {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  return download;
}

const nameColumn = (table: string[][]) => table.slice(1).map((row) => row[1]);

test("Export on Contacts downloads the rows the table shows, in its order, then follows a new sort", async ({
  page,
}) => {
  await page.goto("/contacts");
  await expect(rows(page)).toHaveCount(40);
  await page
    .getByRole("radiogroup", { name: "Status" })
    .getByRole("radio", { name: "Lead" })
    .click();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("a");
  await expect.poll(async () => (await names(page)).length).toBeLessThan(40);

  const nameHeading = page.getByRole("columnheader", { name: "Name" });
  await nameHeading.getByRole("button").click();
  await expect(nameHeading).toHaveAttribute("aria-sort", "ascending");
  let shown = await names(page);
  expect(shown.length).toBeGreaterThan(1);

  let download = await pressExport(page);
  expect(download.suggestedFilename()).toBe(`accountable-contacts-${await teamToday(page)}.csv`);
  let table = await csvRows(download);
  expect(table[0].slice(0, 3)).toEqual(["ID", "Name", "Email"]);
  expect(nameColumn(table)).toEqual(shown);
  await expect(page.getByText(`Exported ${shown.length} contacts`, { exact: true })).toBeVisible();

  await nameHeading.getByRole("button").click();
  await expect(nameHeading).toHaveAttribute("aria-sort", "descending");
  shown = await names(page);
  download = await pressExport(page);
  table = await csvRows(download);
  expect(nameColumn(table)).toEqual(shown);
});

test("Export on Organizations and on Deals each download what their table shows", async ({
  page,
}) => {
  for (const kind of ["organizations", "deals"]) {
    await page.goto(`/${kind}`);
    await expect(rows(page).first()).toBeVisible();
    const shown = await names(page);
    const download = await pressExport(page);
    expect(download.suggestedFilename()).toBe(`accountable-${kind}-${await teamToday(page)}.csv`);
    expect(nameColumn(await csvRows(download))).toEqual(shown);
  }
});

test("Export with nothing showing downloads just the headings", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("no such contact");
  await expect(rows(page)).toHaveCount(0);
  const table = await csvRows(await pressExport(page));
  expect(table).toHaveLength(1);
  await expect(page.getByText("Exported 0 contacts", { exact: true })).toBeVisible();
});

test("Export all data in the user menu downloads the .zip and says so", async ({ page }) => {
  await page.goto("/deals");
  await expect(rows(page).first()).toBeVisible();
  await menuButton(page).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: "Export all data" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(`accountable-${await teamToday(page)}.zip`);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await expect(page.getByText("Exported all data", { exact: true })).toBeVisible();
  await expect(page.getByRole("menu")).toBeHidden();
});
