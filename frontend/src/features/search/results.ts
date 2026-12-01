// What the search's results panel shows, worked out from the API's reply (spec S2 to S5).

import type { Stage } from "../../lib/stages";
import type { SearchResults } from "./api";

export type Kind = "organizations" | "contacts" | "deals";

/** The groups, in the order they show (S2). */
const KINDS: Kind[] = ["organizations", "contacts", "deals"];

const LABELS: Record<Kind, string> = {
  organizations: "Organizations",
  contacts: "Contacts",
  deals: "Deals",
};

const ONE: Record<Kind, string> = {
  organizations: "organization",
  contacts: "contact",
  deals: "deal",
};

/** A row in the panel: a record, or a group's "Show all" link. Each one can be highlighted. */
export type Option = {
  /** Unique in the panel, for the row's element id. */
  key: string;
  href: string;
} & (
  | { type: "record"; name: string; detail: string | null; stage: Stage | null }
  | { type: "show-all"; label: string }
);

export type Group = { kind: Kind; label: string; options: Option[] };

function records(found: SearchResults, kind: Kind): Option[] {
  if (kind === "organizations") {
    return found.organizations.results.map((r) => ({
      key: `organization-${r.id}`,
      href: `/organizations/${r.id}`,
      type: "record",
      name: r.name,
      detail: r.industry,
      stage: null,
    }));
  }
  if (kind === "contacts") {
    return found.contacts.results.map((r) => ({
      key: `contact-${r.id}`,
      href: `/contacts/${r.id}`,
      type: "record",
      name: r.name,
      detail: r.organization_name,
      stage: null,
    }));
  }
  return found.deals.results.map((r) => ({
    key: `deal-${r.id}`,
    href: `/deals/${r.id}`,
    type: "record",
    name: r.name,
    detail: r.organization_name,
    stage: r.stage,
  }));
}

/**
 * Organizations, Contacts and Deals, in that order, leaving out a group with no matches. A
 * group with more than it shows ends with "Show all in Contacts", which opens that table with
 * its search set to the same text (S2, T6).
 */
export function groupsOf(found: SearchResults, text: string): Group[] {
  return KINDS.filter((kind) => found[kind].results.length > 0).map((kind) => {
    const options = records(found, kind);
    if (found[kind].total > found[kind].results.length) {
      options.push({
        key: `${kind}-all`,
        href: `/${kind}?${new URLSearchParams({ q: text })}`,
        type: "show-all",
        label: `Show all in ${LABELS[kind]}`,
      });
    }
    return { kind, label: LABELS[kind], options };
  });
}

/** S4 */
export const noMatches = (text: string) => `No organizations, contacts or deals match "${text}".`;

const count = (n: number, kind: Kind) => `${n} ${n === 1 ? ONE[kind] : kind}`;

/** What a screen reader hears, such as "2 organizations and 1 deal match "north"." (S5) */
export function announcement(found: SearchResults, text: string): string {
  const parts = KINDS.filter((kind) => found[kind].total > 0).map((kind) =>
    count(found[kind].total, kind),
  );
  if (parts.length === 0) return noMatches(text);
  const list =
    parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  const total = KINDS.reduce((sum, kind) => sum + found[kind].total, 0);
  return `${list} ${total === 1 ? "matches" : "match"} "${text}".`;
}
