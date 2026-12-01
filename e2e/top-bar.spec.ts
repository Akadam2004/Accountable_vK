import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, menuButton } from "./helpers";

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not on screen.");
  return box;
}

/** Every page, by its address and its title, the record pages taken from the API. */
async function pages(page: Page): Promise<[string, string][]> {
  const [organization] = await api(page).get<{ id: number; name: string }[]>("/organizations");
  const [contact] = await api(page).get<{ id: number; name: string }[]>("/contacts");
  const [deal] = await api(page).get<{ id: number; name: string }[]>("/deals");
  return [
    ["/", "Dashboard"],
    ["/organizations", "Organizations"],
    ["/contacts", "Contacts"],
    ["/deals", "Deals"],
    ["/pipeline", "Pipeline"],
    [`/organizations/${organization.id}`, organization.name],
    [`/contacts/${contact.id}`, contact.name],
    [`/deals/${deal.id}`, deal.name],
    ["/reports", "Page not found"],
  ];
}

test("every page has the 64px top bar over its header row, with the 400px search at the left and the user menu at the right end (spec 4.4, U9)", async ({
  page,
}) => {
  for (const [path, title] of await pages(page)) {
    await page.goto(path);
    const heading = page.getByRole("heading", { level: 1, name: title });
    await expect(heading).toBeVisible();
    const bar = await boxOf(page.getByTestId("top-bar"));
    const search = await boxOf(
      page.getByRole("combobox", { name: "Search organizations, contacts and deals" }),
    );
    const header = await boxOf(heading.locator("xpath=ancestor::header[1]"));

    expect(bar.height, path).toBe(64);
    expect(bar.y, path).toBe(0);
    expect(search.width, path).toBe(400);
    expect(search.x, path).toBe(bar.x);
    // Its sides line up with the content's, and the header row starts under it.
    expect(bar.x, path).toBe(header.x);
    expect(bar.x + bar.width, path).toBeCloseTo(header.x + header.width, 0);
    expect(header.y, path).toBeGreaterThanOrEqual(bar.y + bar.height);
    // The page starts straight under the bar, which takes the place of the top padding.
    const content = await boxOf(
      page.getByTestId("top-bar").locator("xpath=following-sibling::*[1]"),
    );
    expect(content.y, path).toBe(bar.y + bar.height);

    // The user menu's button sits at the right end of the bar, in the middle of its height, and
    // the header row holds nothing for the theme (U9).
    const menu = await boxOf(menuButton(page));
    expect(menu.x + menu.width, path).toBeCloseTo(bar.x + bar.width, 0);
    expect(menu.y + menu.height / 2, path).toBeCloseTo(bar.y + bar.height / 2, 0);
    await expect(
      heading.locator("xpath=ancestor::header[1]").getByRole("button", { name: /mode|theme/i }),
    ).toHaveCount(0);
  }
});

test("on the pipeline the top bar spans the full width (spec 4.4)", async ({ page }) => {
  await page.setViewportSize({ width: 2200, height: 900 });
  await page.goto("/deals");
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  const narrow = await boxOf(page.getByTestId("top-bar"));

  await page.goto("/pipeline");
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  const wide = await boxOf(page.getByTestId("top-bar"));
  const sidebar = await boxOf(page.getByRole("navigation", { name: "Main" }));
  // The content area's 24px sides, and nothing else, sit between the bar and the edges.
  expect(wide.width).toBeGreaterThan(narrow.width);
  expect(wide.x + wide.width).toBeCloseTo(2200 - 24, 0);
  expect(wide.x).toBeGreaterThan(sidebar.x);
});
