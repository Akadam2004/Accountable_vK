# Spec: Organizations

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `records.md` (an organization's fields in 2.1a, the field rules, the delete dialog, and what every table and record page share), `contacts.md` and `deals.md` (an organization's contacts and deals).

## 2.3 Deletes

- **2.3b Organization:** its contacts and deals are kept, with no organization.

## 2.4 Sections

Organizations table:

- **T3** Organizations: name, industry, website, number of contacts, number of deals, open deal value.

Record page:

- **R1** Organization (`/organizations/:id`): its details with Edit and Delete, then its contacts and its deals as compact tables, each with an "Add" that starts the new record linked to this organization, then its timeline (R6).

- **R6** Organization timeline: at the bottom of the right column, under Contacts and Deals. It holds every activity on the organization's contacts or its deals, stage changes included, newest first (R4).
  - Each entry links to its contact and its deal, whichever it has.
  - An activity on a contact here and a deal at another organization shows on both timelines, once on each.
  - The timeline follows today's links, so an activity moves with its contact or deal.
  - Log activity, Edit, Delete and Mark done work as on the other record pages (2.1i).
  - Its empty line is "No activity yet. Log a call, email or note with one of its contacts or deals."

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A1 | `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Organizations, with counts and open value in the list |
