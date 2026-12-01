import { describe, expect, it } from "vitest";
import type { SearchResults } from "./api";
import { announcement, groupsOf, noMatches } from "./results";

const none = { total: 0, results: [] };

const found = (overrides: Partial<SearchResults>): SearchResults => ({
  organizations: none,
  contacts: none,
  deals: none,
  ...overrides,
});

const northwind = { id: 1, name: "Northwind Ltd", industry: "Logistics" };
const grace = { id: 7, name: "Grace North", organization_name: "Northwind Ltd" };
const rollout = {
  id: 3,
  name: "North rollout",
  organization_name: "Northwind Ltd",
  stage: "proposal" as const,
};

describe("groupsOf", () => {
  it("puts the groups in the order Organizations, Contacts, Deals (spec S2)", () => {
    const groups = groupsOf(
      found({
        deals: { total: 1, results: [rollout] },
        contacts: { total: 1, results: [grace] },
        organizations: { total: 1, results: [northwind] },
      }),
      "north",
    );
    expect(groups.map((g) => g.label)).toEqual(["Organizations", "Contacts", "Deals"]);
  });

  it("leaves out a group with no matches (S2)", () => {
    const groups = groupsOf(found({ deals: { total: 1, results: [rollout] } }), "north");
    expect(groups.map((g) => g.label)).toEqual(["Deals"]);
    expect(groupsOf(found({}), "zeta")).toEqual([]);
  });

  it("gives each result its page and what tells it apart (S3)", () => {
    const [orgs, contacts, deals] = groupsOf(
      found({
        organizations: { total: 1, results: [northwind] },
        contacts: { total: 1, results: [grace] },
        deals: { total: 1, results: [rollout] },
      }),
      "north",
    );
    expect(orgs.options[0]).toMatchObject({
      href: "/organizations/1",
      name: "Northwind Ltd",
      detail: "Logistics",
      stage: null,
    });
    expect(contacts.options[0]).toMatchObject({ href: "/contacts/7", detail: "Northwind Ltd" });
    expect(deals.options[0]).toMatchObject({
      href: "/deals/3",
      detail: "Northwind Ltd",
      stage: "proposal",
    });
  });

  it('ends a group with "Show all" only when there are more than it shows (S2, T6)', () => {
    const contacts = Array.from({ length: 5 }, (_, i) => ({ ...grace, id: i + 1 }));
    const [five] = groupsOf(found({ contacts: { total: 5, results: contacts } }), "north");
    expect(five.options.map((o) => o.type)).not.toContain("show-all");

    const [more] = groupsOf(found({ contacts: { total: 8, results: contacts } }), "grace n");
    expect(more.options.at(-1)).toEqual({
      key: "contacts-all",
      type: "show-all",
      label: "Show all in Contacts",
      href: "/contacts?q=grace+n",
    });
  });
});

describe("what's announced (S4, S5)", () => {
  it("says how many of each kind match", () => {
    expect(
      announcement(
        found({
          organizations: { total: 2, results: [northwind] },
          contacts: { total: 1, results: [grace] },
          deals: { total: 9, results: [rollout] },
        }),
        "north",
      ),
    ).toBe('2 organizations, 1 contact and 9 deals match "north".');
    expect(announcement(found({ deals: { total: 1, results: [rollout] } }), "roll")).toBe(
      '1 deal matches "roll".',
    );
  });

  it("says when nothing matches", () => {
    expect(noMatches("zeta")).toBe('No organizations, contacts or deals match "zeta".');
    expect(announcement(found({}), "zeta")).toBe(noMatches("zeta"));
  });
});
