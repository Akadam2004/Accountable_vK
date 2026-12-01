import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { stubApi } from "../../test/api";
import { renderWithProviders } from "../../test/render";
import type { SearchResults } from "./api";
import { SEARCH_LABEL, SiteSearch } from "./SiteSearch";

const none = { total: 0, results: [] };

const north: SearchResults = {
  organizations: { total: 1, results: [{ id: 1, name: "Northwind Ltd", industry: "Logistics" }] },
  contacts: {
    total: 7,
    results: [
      { id: 7, name: "Grace North", organization_name: "Northwind Ltd" },
      { id: 8, name: "Sam Northcott", organization_name: null },
    ],
  },
  deals: {
    total: 1,
    results: [
      { id: 3, name: "North rollout", organization_name: "Fabrikam", stage: "negotiation" },
    ],
  },
};

const nothing: SearchResults = { organizations: none, contacts: none, deals: none };

/** The same reply for what's typed and for each text on the way to it, as it's typed. */
function searches(word: string, reply: SearchResults | (() => Promise<SearchResults>)) {
  return Object.fromEntries(
    [...word].map((_, i) => [`GET /search?q=${encodeURIComponent(word.slice(0, i + 1))}`, reply]),
  );
}

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function renderSearch() {
  const { queryClient } = renderWithProviders(
    <Routes>
      <Route
        path="*"
        element={
          <>
            <SiteSearch />
            <button type="button">Elsewhere</button>
            <Where />
          </>
        }
      />
    </Routes>,
  );
  return {
    box: screen.getByRole("combobox", { name: SEARCH_LABEL }),
    user: userEvent.setup(),
    queryClient,
  };
}

const where = () => screen.getByTestId("where").textContent;
const results = () => screen.queryByRole("listbox", { name: "Search results" });

describe("SiteSearch", () => {
  it("has the placeholder, and shows results from the first letter (spec S1, S2)", async () => {
    const requests = stubApi(searches("n", north));
    const { box, user } = renderSearch();
    expect(box).toHaveAttribute("placeholder", "Search organizations, contacts and deals");
    expect(results()).toBeNull();

    await user.type(box, "n");
    const list = await screen.findByRole("listbox", { name: "Search results" });
    expect(requests.map((r) => r.path)).toEqual(["/search?q=n"]);
    expect(within(list).getAllByRole("group")).toHaveLength(3);
    expect(within(list).getByRole("group", { name: "Organizations" })).toBeVisible();
    expect(within(list).getByRole("group", { name: "Contacts" })).toBeVisible();
    expect(within(list).getByRole("group", { name: "Deals" })).toBeVisible();
  });

  it("shows what tells each result apart, with a deal's stage badge (S3)", async () => {
    stubApi(searches("north", north));
    const { box, user } = renderSearch();
    await user.type(box, "north");
    expect(await screen.findByRole("option", { name: /^Northwind Ltd/ })).toHaveTextContent(
      "Northwind LtdLogistics",
    );
    expect(screen.getByRole("option", { name: /Grace North/ })).toHaveTextContent(
      "Grace NorthNorthwind Ltd",
    );
    expect(screen.getByRole("option", { name: /Sam Northcott/ })).toHaveTextContent(
      /^Sam Northcott$/,
    );
    expect(screen.getByRole("option", { name: /North rollout/ })).toHaveTextContent(
      "North rolloutFabrikamNegotiation",
    );
    expect(screen.getByRole("option", { name: "Show all in Contacts" })).toBeVisible();
  });

  it("says when nothing matches (S4)", async () => {
    stubApi(searches("zeta", nothing));
    const { box, user } = renderSearch();
    await user.type(box, "zeta");
    expect(
      await screen.findByText('No organizations, contacts or deals match "zeta".', {
        selector: "p",
      }),
    ).toBeVisible();
    expect(results()).toBeNull();
  });

  describe("from the keyboard (S5)", () => {
    it("moves through the results and the Show all link with Down and Up", async () => {
      stubApi(searches("north", north));
      const { box, user } = renderSearch();
      await user.type(box, "north");
      await screen.findByRole("listbox");
      const highlighted = () =>
        document.getElementById(box.getAttribute("aria-activedescendant") ?? "")?.textContent;

      expect(box).not.toHaveAttribute("aria-activedescendant");
      await user.keyboard("{ArrowDown}");
      expect(highlighted()).toBe("Northwind LtdLogistics");
      await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
      expect(highlighted()).toBe("Show all in Contacts");
      expect(screen.getByRole("option", { name: "Show all in Contacts" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await user.keyboard("{ArrowDown}");
      expect(highlighted()).toMatch(/^North rollout/);
      await user.keyboard("{ArrowDown}");
      expect(highlighted()).toBe("Northwind LtdLogistics");
      await user.keyboard("{ArrowUp}");
      expect(highlighted()).toMatch(/^North rollout/);
    });

    it("opens the highlighted one with Enter, and clears the box", async () => {
      stubApi(searches("north", north));
      const { box, user } = renderSearch();
      await user.type(box, "north");
      await screen.findByRole("listbox");
      await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
      expect(where()).toBe("/contacts/7");
      expect(box).toHaveValue("");
      expect(results()).toBeNull();
    });

    it("opens Show all with Enter, with the table's search set (T6)", async () => {
      stubApi(searches("north", north));
      const { box, user } = renderSearch();
      await user.type(box, "north");
      await screen.findByRole("listbox");
      await user.keyboard("{ArrowUp}{ArrowUp}{Enter}");
      expect(where()).toBe("/contacts?q=north");
    });

    it("closes the results with Escape, then clears the box", async () => {
      stubApi(searches("north", north));
      const { box, user } = renderSearch();
      await user.type(box, "north");
      await screen.findByRole("listbox");
      await user.keyboard("{Escape}");
      expect(results()).toBeNull();
      expect(box).toHaveValue("north");
      expect(box).toHaveAttribute("aria-expanded", "false");

      await user.keyboard("{ArrowDown}");
      expect(results()).toBeVisible();
      await user.keyboard("{Escape}{Escape}");
      expect(box).toHaveValue("");
      expect(box).toHaveFocus();
    });
  });

  it("opens a result on a click and clears the box (S5)", async () => {
    stubApi(searches("north", north));
    const { box, user } = renderSearch();
    await user.type(box, "north");
    await user.click(await screen.findByRole("option", { name: /North rollout/ }));
    expect(where()).toBe("/deals/3");
    expect(box).toHaveValue("");
    expect(results()).toBeNull();
  });

  it("closes the results on a click anywhere else (S5)", async () => {
    stubApi(searches("north", north));
    const { box, user } = renderSearch();
    await user.type(box, "north");
    await screen.findByRole("listbox");
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(results()).toBeNull();
    expect(where()).toBe("/");
  });

  it("has the combobox roles, and announces the count (S5)", async () => {
    stubApi(searches("north", north));
    const { box, user } = renderSearch();
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(box).toHaveAttribute("aria-autocomplete", "list");
    await user.type(box, "north");
    const list = await screen.findByRole("listbox", { name: "Search results" });
    expect(box).toHaveAttribute("aria-expanded", "true");
    expect(box).toHaveAttribute("aria-controls", list.id);
    expect(within(list).getAllByRole("option")).toHaveLength(5);
    expect(screen.getByRole("status")).toHaveTextContent(
      '1 organization, 7 contacts and 1 deal match "north".',
    );
  });

  it("trims spaces at either end before it asks (S6)", async () => {
    const requests = stubApi(searches("north", north));
    const { box, user } = renderSearch();
    await user.type(box, "  north  ");
    await screen.findByRole("listbox");
    expect(requests.every((r) => !r.path.includes("%20"))).toBe(true);
    expect(requests.at(-1)?.path).toBe("/search?q=north");
  });

  it("keeps the newer results when an older reply arrives late", async () => {
    let release = () => {};
    const late = new Promise<void>((resolve) => (release = resolve));
    const newer: SearchResults = { ...nothing, deals: north.deals };
    stubApi({
      "GET /search?q=n": async () => {
        await late;
        return north;
      },
      "GET /search?q=no": newer,
    });
    const { box, user, queryClient } = renderSearch();
    await user.type(box, "no");
    expect(await screen.findByRole("option", { name: /North rollout/ })).toBeVisible();

    release();
    await expect.poll(() => queryClient.getQueryData(["search", "n"])).toEqual(north);
    expect(screen.queryByRole("option", { name: /^Northwind Ltd/ })).toBeNull();
    expect(screen.getAllByRole("option")).toHaveLength(1);
  });
});
