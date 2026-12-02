# Spec: Export

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds exporting data as CSV files: the Export button on each table, "Export all data", what's in the files and the export API.

Related: `records.md` (the fields exported, 2.1a, who added and changed a record, 2.1b, and the tables, T1 and 4.6), `users.md` (the user menu that holds "Export all data", U9, and U1, which gives every route a sign-in), `deploy.md` (the content security policy a download works under, 3.7, and the team's time, C23), `design.md` (the buttons and toasts, 4.5, and the words, 4.7).

## Decisions

- **C27. The API writes the files.** The import (idea 9 in `docs/IDEAS.md`) will read these files back, in the backend, so the backend is the one place that says what's in them: their columns, their order and how each value is written. Tables search and sort in the browser (3.3), so for a table's export the browser sends the ids of the rows it shows, in order, and the API writes those records in that order.
- **C28. No cell runs as a formula.** A spreadsheet runs a cell that starts with `=`, `+`, `-` or `@` as a formula, and one written by someone with bad intent can fetch data or run commands when the file is opened (OWASP's "CSV injection"). So any text that starts with one of those, or with a tab or a carriage return, is written with a `'` in front, which spreadsheets take to mean "this is text". Numbers aren't text, so they're never changed. A phone number such as `+44 20 7946 0000` therefore shows as text, which is how it should read anyway.

## 2.10 Export

- **E1 Export on a table:** the Organizations, Contacts and Deals tables each have a secondary "Export" button with Lucide's Download icon, in the header row before the Add button (4.4). It downloads a CSV of the rows the table shows, after its search and (on Contacts) its status filter, in the table's sort order. The file is named with the kind and the team's date (C23), such as `accountable-contacts-2026-12-02.csv`. With no rows showing, the file holds only its heading row. The button is disabled until the list has loaded.
- **E2 Export all data:** "Export all data", in the user menu (U9), downloads `accountable-2026-12-02.zip` holding `organizations.csv`, `contacts.csv`, `deals.csv` and `activities.csv`, with every record of each kind, stage changes included. Organizations, contacts and deals are in name order, and activities newest first.
- **E3 Columns:** each file has a heading row, then one row per record. A record's ID comes first, and a linked record shows as both its name and its ID. Each file ends with Added by, Added on, Last changed by and Last changed on (2.1b), with the name left empty when no one is known.
  - Organizations: ID, Name, Website, Industry, Notes, Contacts, Deals, Open value.
  - Contacts: ID, Name, Email, Phone, Job title, Status, Organization, Organization ID.
  - Deals: ID, Name, Stage, Value, Probability, Close date, Furthest stage, Organization, Organization ID, Main contact, Main contact ID.
  - Activities: ID, Type, Description, Date, Follow-up date, Done, Contact, Contact ID, Deal, Deal ID, Organization, From stage, To stage. Organization is the deal's organization, or the contact's when there's no deal, as on the dashboard.
- **E4 Format:** UTF-8 with a byte-order mark, so Excel reads accents right; commas between values, quotes where a value needs them, and CRLF line ends (RFC 4180). Amounts and probabilities are whole numbers (`125000`, `75`). Dates are `2026-03-12`, and times are `2026-03-12 09:12` in the team's time (C23). Stages, statuses and types are the words the app shows ("Negotiation", "Lead", "Stage change"), done is Yes or No, and an empty field is empty.
- **E5 Formulas:** text is written as C28 says.
- **E6 While it exports:** the Export button reads "Exporting" and can't be pressed again until the file arrives, and picking "Export all data" again does nothing until its file arrives. Then the file downloads and a toast says "Exported 40 contacts" ("Exported 1 contact"), or "Exported all data" for E2. If it fails, an error toast gives the reason, and nothing downloads.
- **E7 Who:** anyone signed in can export (U1), as everyone can do everything until there are roles.

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A14 | `POST /export/{kind}` | `kind` is `organizations`, `contacts` or `deals`, and the body is `{"ids": [3, 1, 2]}`. It returns that kind's CSV (E3, E4) holding those records in that order, skipping ids that no longer exist, with `Content-Disposition` naming the file (E1). Any other `kind` is 404. It changes nothing: it's a POST only so a long list of ids fits. |
| A15 | `GET /export` | The .zip of all four files (E2), with `Content-Disposition` naming it |
