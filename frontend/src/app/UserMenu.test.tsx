import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MODE_KEY } from "../lib/colourMode";
import { session } from "../lib/session";
import { fileReply, stubApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import { captureSavedFiles } from "../test/savedFiles";
import type { Me } from "./me";
import { UserMenu } from "./UserMenu";

const alex: Me = {
  id: 1,
  name: "Alex Morgan",
  email: "alex.morgan@example.com",
  initials: "AM",
  time_zone: null,
};

const isDark = () => document.documentElement.dataset.theme === "dark";

beforeEach(() => {
  stubApi({ "GET /me": alex });
});

async function openMenu() {
  renderWithProviders(<UserMenu />);
  const button = await screen.findByRole("button", { name: "AM, menu for Alex Morgan" });
  const user = userEvent.setup();
  await user.click(button);
  return { button, user, menu: await screen.findByRole("menu") };
}

describe("UserMenu", () => {
  it('shows the initials on a button named "AM, menu for Alex Morgan", with the tooltip "Menu for Alex Morgan" (spec U9)', async () => {
    renderWithProviders(<UserMenu />);
    const button = await screen.findByRole("button", { name: "AM, menu for Alex Morgan" });
    expect(button).toHaveTextContent(/^AM$/);
    await userEvent.setup().tab();
    expect(button).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Menu for Alex Morgan");
  });

  it("holds the name and email, the three themes with a tick by the current one, and Sign out (U9, M1)", async () => {
    const { menu } = await openMenu();
    expect(within(menu).getByText("Alex Morgan")).toBeVisible();
    expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
    expect(within(menu).getByText("Theme")).toBeVisible();

    const themes = within(within(menu).getByRole("group", { name: "Theme" })).getAllByRole(
      "menuitemradio",
    );
    expect(themes.map((t) => t.textContent)).toEqual(["Light", "Dark", "System"]);
    // Nobody has chosen, so it's on System (M5).
    expect(themes.map((t) => t.getAttribute("aria-checked"))).toEqual(["false", "false", "true"]);
    expect(themes[2].querySelector("svg.lucide-check")).not.toBeNull();
    expect(themes[0].querySelector("svg.lucide-check")).toBeNull();

    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Export all data", "Sign out"]);
    expect(items[0].querySelector("svg.lucide-download")).not.toBeNull();
  });

  it("exports all data with the keyboard, then shows it did (spec E2, E6)", async () => {
    const saved = captureSavedFiles();
    stubApi({
      "GET /me": alex,
      "GET /export": fileReply("PK", "accountable-2026-12-02.zip", "application/zip"),
    });
    const { button, user } = await openMenu();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Export all data" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(await screen.findByText("Exported all data")).toBeVisible();
    expect(saved).toEqual(["accountable-2026-12-02.zip"]);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toBeVisible();
  });

  it("doesn't start a second export of all data while the first is on its way (spec E6)", async () => {
    const saved = captureSavedFiles();
    let arrive = () => {};
    const held = new Promise<void>((resolve) => (arrive = resolve));
    const requests = stubApi({
      "GET /me": alex,
      "GET /export": async () => {
        await held;
        return fileReply("PK", "accountable-2026-12-02.zip", "application/zip");
      },
    });
    const { menu, user } = await openMenu();
    await user.click(within(menu).getByRole("menuitem", { name: "Export all data" }));
    await user.click(screen.getByRole("button", { name: "AM, menu for Alex Morgan" }));
    await user.click(
      within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Export all data" }),
    );
    arrive();

    expect(await screen.findByText("Exported all data")).toBeVisible();
    expect(saved).toEqual(["accountable-2026-12-02.zip"]);
    expect(requests.filter((r) => r.path === "/export")).toHaveLength(1);
  });

  it("shows the reason when exporting all data fails", async () => {
    const saved = captureSavedFiles();
    stubApi({ "GET /me": alex });
    const { menu, user } = await openMenu();
    await user.click(within(menu).getByRole("menuitem", { name: "Export all data" }));
    expect(await screen.findByText("Not found.")).toBeVisible();
    expect(saved).toEqual([]);
  });

  it("applies a theme picked from it at once, and closes (M1)", async () => {
    const { user, menu } = await openMenu();
    await user.click(within(menu).getByRole("menuitemradio", { name: "Dark" }));
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(MODE_KEY)).toBe("dark");
    expect(screen.queryByRole("menu")).toBeNull();

    await user.click(screen.getByRole("button", { name: "AM, menu for Alex Morgan" }));
    expect(
      within(await screen.findByRole("menu")).getByRole("menuitemradio", { name: "Dark" }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("works from the keyboard, and Escape gives the focus back to the button (U9, N6)", async () => {
    renderWithProviders(<UserMenu />);
    const button = await screen.findByRole("button", { name: "AM, menu for Alex Morgan" });
    const user = userEvent.setup();
    await user.tab();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");

    // Opening with Enter starts on the first theme. Down reaches Dark, and Space picks it.
    expect(within(menu).getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(within(menu).getByRole("menuitemradio", { name: "Dark" })).toHaveFocus();
    await user.keyboard(" ");
    expect(isDark()).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveFocus();

    await user.keyboard("{Enter}");
    await screen.findByRole("menu");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("signs out (U4)", async () => {
    const signOut = vi.spyOn(session, "signOut").mockResolvedValue();
    const { user, menu } = await openMenu();
    await user.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
