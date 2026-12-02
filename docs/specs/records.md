# Spec: Records

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds what the four records share. Each record's own rules, table columns, page and API are in its area file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

Related: `users.md` (who added and changed a record, U7, and people's names, U5), `platform.md` (the database, 3.2, and the API's errors, A10), `design.md` (tables, search, forms, the delete dialog and empty states, 4.5).

## Decisions

- **C26. A save can't overwrite someone else's.** With a team on the same records, two people can have the same deal open, and without a check the second save would quietly undo the first. So each record has a `version`, a number that starts at 1 and goes up by one on every change, and an edit or a delete sends the version it started from. The API refuses it with 409 if the record has changed since. It's a number rather than `updated_at` because times are kept to the second, and two saves in the same second would look the same.

## 2.1 Records

**2.1a** The four records, with required fields in bold:

| Record | Fields (required in bold) | Links |
|---|---|---|
| Organization | **name**, website, industry, notes | has many contacts and deals |
| Contact | **name**, email, phone, job title, status (lead, qualified or customer; lead by default) | optional organization |
| Deal | **name**, **stage**, **value** (whole US dollars, 0 or more), probability (0 to 100), close date, position in its column, furthest stage | optional organization, optional main contact |
| Activity | **type** (note, call or email), **description**, **date**, follow-up date, done | a contact, a deal, or both (at least one) |

**2.1b** Every record also has `created_at` and `updated_at`, set when it's created and when it's changed, and `created_by` and `updated_by`, the people who added it and last changed it (U7), and `version` (C26). A record from a local database made before sign-in has no one in either, and nor does the sample data in Supabase (C24).

Field rules:

- **2.1c** Website and email are checked for a sensible format only when they're filled in.
- **2.1d** Industry is free text, with the industries already in use offered as suggestions.

The field rules for one record are in its area file: 2.1e and 2.1g in `deals.md`, and 2.1f in `activities.md`.

Saving:

- **2.1h** An edit or a delete of an organization, contact, deal or activity is refused if someone else has changed the record since it was opened (C26). Nothing is saved, the form or the delete dialog stays open and says who changed it (4.7), and "Reload" brings in their changes in place of what was typed. A record someone else has deleted says so when it's saved or deleted. A pipeline move and Mark done (with its Undo) don't check, since each sets one thing and can't undo anyone else's edit.

## 2.3 Deletes

**2.3a** Deleting always asks first, in a dialog that names the record and says what happens to what it's linked to, with the counts, for example: "Delete Northwind Ltd? Its 4 contacts and 2 deals will be kept, with no organization."

What each delete does is in that record's area file: 2.3b in `organizations.md`, 2.3c in `contacts.md`, 2.3d in `deals.md` and 2.3e in `activities.md`.

## 2.4 Sections

**Organizations, Contacts and Deals** tables:

- **T1** A search box that matches as you type (case-insensitive, on the text columns), sortable columns (click a heading to sort ascending, again for descending, with empty values last both ways), an "Add" button, and Edit and Delete on each row.
- **T2** Clicking a row's name opens the record.
- **T6** The search, sort and filter are kept in the URL, so a refresh keeps them.

Each table's columns are in its area file (T3 to T5), and so is each record page (R1 to R4).

Record pages:

- **R5** Every record page's details show who added the record and when, and, once it has been changed since, who last changed it and when (U7, 4.7). When no one is known, the name is left out.

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A6 | `GET /{kind}/{id}/delete-impact` | The counts for the delete dialog |

## 4.6 Screens

**Tables:** header row (title, the Export button and the Add button), a toolbar (search and, on Contacts, the status filter as a segmented control), then the table panel. A count under the table: "40 contacts".

**Record pages:** a two-column layout. The left column (about 360px) holds a details panel with the fields as label and value pairs, and Edit and Delete at the top, ending with who added the record and who last changed it (R5) in `--ink-muted` 12px; below it the linked records. The right column holds the timeline panel: a "Log activity" button that opens a short inline form (type as three toggle buttons, description, date defaulting to now, optional follow-up date), then the entries on a vertical line, each with a round icon (note, phone, mail, or an arrow in the stage colour for stage changes) and the name of who added it beside its date. Overdue follow-ups on the timeline show their date in `--raspberry-text`.
