# Spec: Search

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds the search in the top bar, which finds any organization, contact or deal.

Related: `records.md` (the tables' own search, T1 and T6), `design.md` (the top bar, 4.4, and the search field, 4.5), `platform.md` (the database, 3.2).

## Decisions

- **C20. Search matches a lower-case copy of each name.** SQLite and Postgres treat case differently: SQLite's `LIKE` ignores case for English letters only, and Postgres's `LIKE` doesn't ignore it at all. So each organization, contact and deal also stores its name in lower case, made by the API in Python whenever the name is saved, and search lower-cases what's typed the same way before matching it with `LIKE`. Matching then works the same on both databases, accented letters included.

## 2.9 Search

- **S1** A search box at the left of the top bar on every page (4.4), with the placeholder "Search organizations, contacts and deals", finds any organization, contact or deal whose name contains what's typed, in any case (C20). It searches names only.
- **S2** Results show under the box as you type, from the first letter, in up to three groups, Organizations, Contacts and Deals, in that order, leaving out a group with no matches. In each group, names that start with what's typed come first, then the rest, each in alphabetical order. A group shows up to 5 results; one with more ends with "Show all in Contacts" (or Organizations, or Deals), which opens that table with its search set to the same text (T1, T6).
- **S3** Each result shows its name and, in `--ink-muted`, what tells it apart: an organization's industry, a contact's organization, and a deal's organization, with its stage badge.
- **S4** With no matches, the results say: No organizations, contacts or deals match "zeta".
- **S5** The box works as a combobox. Down and Up move through the results and the "Show all" links, Enter opens the one highlighted, and Escape closes the results, or clears the box when they're already closed. Clicking a result opens it too. Opening a result goes to its page, clears the box and closes the results, and so does clicking anywhere else. A screen reader hears how many results there are.
- **S6** `%` and `_` match themselves, like any other character, and spaces at either end are ignored.

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A12 | `GET /search?q=` | Up to 5 organizations, contacts and deals whose names contain `q`, in the order in S2, with how many of each kind match in all |

## 4.6 Screens

**Search results:** a `--raised` panel (C16) that opens under the search box, 480px wide, with 8px corners and `--shadow-pop`, up to 480px tall and scrolling inside. Each group starts with its name as a label (12px / 600, `--ink-muted`). Each result is a 40px row with the name in `--ink` and, after it, its organization or industry in `--ink-muted`, with a deal's stage badge at the right. The highlighted row has `--hover`. "Show all in Contacts" is in `--sea-green-text`.
