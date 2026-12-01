import type { Locator, Page } from "@playwright/test";
import { API_URL, expect, standInToken } from "./fixtures";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const pad = (n: number) => String(n).padStart(2, "0");

/** "Monday 30 November 2026", as the sidebar shows it. */
export function longDate(date = new Date()): string {
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`;
}

/** Today, or `days` from today, as "YYYY-MM-DD" in local time. */
export function isoDate(days = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "12 Mar 2026". */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}`;
}

/** "$48,500". */
export function money(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

/**
 * The API, signed in as the stand-in: to read figures to compare with the screen, and to
 * make changes as someone else would.
 */
export function api(page: Page) {
  async function call<T>(method: string, path: string, data?: unknown): Promise<T> {
    const token = await standInToken(page.request);
    const response = await page.request.fetch(`${API_URL}/api${path}`, {
      method,
      data,
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok()) throw new Error(`${method} ${path}: ${response.status()}`);
    return (response.status() === 204 ? undefined : await response.json()) as T;
  }
  return {
    get: <T>(path: string) => call<T>("GET", path),
    post: <T>(path: string, data: unknown) => call<T>("POST", path, data),
    patch: <T>(path: string, data: unknown) => call<T>("PATCH", path, data),
    delete: (path: string) => call<void>("DELETE", path),
  };
}

/** The table's body rows. */
export function rows(page: Page, table = "table"): Locator {
  return page.locator(`${table} tbody tr`);
}

/** The names in the table's name column, top to bottom. */
export async function names(page: Page): Promise<string[]> {
  return page.locator("table tbody th[scope=row]").allTextContents();
}

/** Raspberry text, `--raspberry-text`. */
export const RASPBERRY_TEXT = "rgb(196, 42, 80)";

/**
 * Drags with real mouse movement in small steps, because dnd-kit's pointer sensor
 * starts a drag only after the pointer has moved.
 */
export async function dragTo(
  page: Page,
  source: Locator,
  target: Locator,
  options: { offsetY?: number } = {},
) {
  // A card below its column's scroll edge can't be grabbed until it's scrolled into view.
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("Can't drag: an element isn't visible.");
  const startX = from.x + from.width / 2;
  const startY = from.y + Math.min(20, from.height / 2);
  const endX = to.x + to.width / 2;
  const endY = to.y + (options.offsetY ?? to.height / 2);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 6, startY + 6, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 20 });
  await page.mouse.move(endX, endY + 1, { steps: 2 });
  await page.mouse.up();
}

/** "$1.2M", "$48.5K", "$900", as the app shortens amounts. */
export function moneyShort(amount: number): string {
  const one = (n: number) => {
    const text = (Math.round(n * 10) / 10).toFixed(1);
    return text.endsWith(".0") ? text.slice(0, -2) : text;
  };
  if (Math.round(amount / 100) / 10 >= 1000) return `$${one(amount / 1e6)}M`;
  if (Math.round(amount) >= 1000) return `$${one(amount / 1e3)}K`;
  return `$${Math.round(amount)}`;
}

export type ApiDeal = {
  id: number;
  name: string;
  stage: string;
  value: number;
  probability: number;
  close_date: string | null;
  created_at: string;
  furthest_stage: string;
};

export type ApiActivity = {
  id: number;
  type: string;
  description: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
};

/** The first day of the earliest of the last 12 months. */
export function windowStart(today = isoDate()): string {
  const [year, month] = today.split("-").map(Number);
  const index = year * 12 + (month - 1) - 11;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}-01`;
}

/**
 * Moves the mouse onto an element in several steps, as a person does. Radix tooltips
 * keep a moment's grace while the pointer travels, and a single jump never ends it.
 */
export async function hoverSlowly(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("Can't hover: the element isn't visible.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
}

/** Opens every page in dark mode, as if the toggle had been used before (spec 3.5). */
export async function useDarkMode(page: Page) {
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
}

/** The user menu's button at the right end of the top bar (spec U9). */
export const menuButton = (page: Page) =>
  page.getByRole("button", { name: "AM, menu for Alex Morgan" });

/** Picks Light, Dark or System from the user menu, which then closes (spec M1). */
export async function pickTheme(page: Page, theme: "Light" | "Dark" | "System") {
  await menuButton(page).click();
  await page.getByRole("menu").getByRole("menuitemradio", { name: theme }).click();
  await expect(page.getByRole("menu")).toBeHidden();
}
