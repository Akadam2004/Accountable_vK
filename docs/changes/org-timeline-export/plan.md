# Plan: an organization's timeline, and exporting data

How `docs/changes/org-timeline-export/intent.md` is built. It's in five phases: the spec, the organization's timeline, the export's backend, the export's frontend, then checks and proof. No migrations. Every file this change touches is listed below; one found during the build goes under "Found during the build", as `AGENTS.md` says.

## Spec changes

The spec is updated first, on this branch, so it describes the product with this change in it.

### New area file: `docs/specs/export.md`

A row in the index in `docs/spec.md`: "Export: the Export button on each table, Export all data, what's in the files and the export API | C27, C28, E1 to E7, A14, A15". It holds:

**Decisions**

- **C27. The API writes the files.** The import (idea 9) will read these files back, in the backend, so the backend is the one place that says what's in them: their columns, their order and how each value is written. Tables search and sort in the browser (3.3), so for a table's export the browser sends the ids of the rows it shows, in order, and the API writes those records in that order.
- **C28. No cell runs as a formula.** A spreadsheet runs a cell that starts with `=`, `+`, `-` or `@` as a formula, and one written by someone with bad intent can fetch data or run commands when the file is opened (OWASP's "CSV injection"). So any text that starts with one of those, or with a tab or a carriage return, is written with a `'` in front, which spreadsheets take to mean "this is text". Numbers aren't text, so they're never changed. A phone number such as `+44 20 7946 0000` therefore shows as text, which is how it should read anyway.

**Requirements**

- **E1 Export on a table:** the Organizations, Contacts and Deals tables each have a secondary "Export" button with Lucide's Download icon, in the header row before the Add button (4.4). It downloads a CSV of the rows the table shows, after its search and (on Contacts) its status filter, in the table's sort order. The file is named with the kind and the team's date (C23), such as `accountable-contacts-2026-12-02.csv`. With no rows showing, the file holds only its heading row.
- **E2 Export all data:** "Export all data", in the user menu (U9), downloads `accountable-2026-12-02.zip` holding `organizations.csv`, `contacts.csv`, `deals.csv` and `activities.csv`, with every record of each kind, stage changes included. Organizations, contacts and deals are in name order, and activities newest first.
- **E3 Columns:** each file has a heading row, then one row per record. A record's ID comes first, and a linked record shows as both its name and its ID. Each file ends with Added by, Added on, Last changed by and Last changed on (2.1b), with the name left empty when no one is known.
  - Organizations: ID, Name, Website, Industry, Notes, Contacts, Deals, Open value.
  - Contacts: ID, Name, Email, Phone, Job title, Status, Organization, Organization ID.
  - Deals: ID, Name, Stage, Value, Probability, Close date, Furthest stage, Organization, Organization ID, Main contact, Main contact ID.
  - Activities: ID, Type, Description, Date, Follow-up date, Done, Contact, Contact ID, Deal, Deal ID, Organization, From stage, To stage. Organization is the deal's organization, or the contact's when there's no deal, as on the dashboard.
- **E4 Format:** UTF-8 with a byte-order mark, so Excel reads accents right; commas between values, quotes where a value needs them, and CRLF line ends (RFC 4180). Amounts and probabilities are whole numbers (`125000`, `75`). Dates are `2026-03-12`, and times are `2026-03-12 09:12` in the team's time (C23). Stages, statuses and types are the words the app shows ("Negotiation", "Lead", "Stage change"), done is Yes or No, and an empty field is empty.
- **E5 Formulas:** text is written as C28 says.
- **E6 While it exports:** the Export button reads "Exporting" and can't be pressed again until the file arrives. Then the file downloads and a toast says "Exported 40 contacts" ("Exported 1 contact"), or "Exported all data" for E2. If it fails, an error toast gives the reason, and nothing downloads.
- **E7 Who:** anyone signed in can export (U1), as everyone can do everything until there are roles.

**API**

| ID | Method and path | Purpose |
|---|---|---|
| A14 | `POST /export/{kind}` | `kind` is `organizations`, `contacts` or `deals`, and the body is `{"ids": [3, 1, 2]}`. It returns that kind's CSV (E3, E4) holding those records in that order, skipping ids that no longer exist, with `Content-Disposition` naming the file (E1). Any other `kind` is 404. It changes nothing: it's a POST only so a long list of ids fits. |
| A15 | `GET /export` | The .zip of all four files (E2), with `Content-Disposition` naming it |

### Changes to the other area files

- **`organizations.md`:**
  - R1 now ends "…each with an 'Add' that starts the new record linked to this organization, then its timeline (R6)."
  - New **R6:** the organization's timeline, at the bottom of the right column. It holds every activity on its contacts or its deals, stage changes included, newest first (R4).
    - Each entry links to its contact and its deal, whichever it has.
    - An activity on a contact here and a deal at another organization shows on both timelines, once on each.
    - The timeline follows today's links, so an activity moves with its contact or deal.
    - Log activity, Edit, Delete and Mark done work as on the other record pages (2.1i).
    - Its empty line is "No activity yet. Log a call, email or note with one of its contacts or deals."
- **`activities.md`:**
  - A5 becomes `GET /activities?contact_id=&deal_id=&organization_id=`. `organization_id` gives the activities whose contact or deal belongs to that organization. An unknown id gives an empty list, as an unknown `contact_id` does.
  - R4 says the timeline is on contact, deal and organization pages.
  - New **2.1i:** an activity logged from an organization's page starts with no contact and no deal. Its contact and deal pickers list that organization's first, under its name, then "Everyone else", as the deal form's picker does (C10). Saving with neither picked shows "Link the activity to a contact, a deal or both."
- **`users.md`:** U9's menu holds the name and email, then Theme, then "Export all data" (E2), then "Sign out".
- **`records.md`:** 4.6 Tables, the header row becomes "(title, the Export button and the Add button)".
- **`design.md`:**
  - 4.4: the Organizations, Contacts and Deals header rows hold the secondary "Export" button before the primary action.
  - 4.5: the user menu has four groups, the third being "Export all data" with Lucide's Download icon.
  - 4.7: the new words, "Export", "Exporting", "Exported 40 contacts", "Exported all data" and the organization timeline's empty line.
- **`platform.md`:**
  - 3.3: the sentence listing where each area's endpoints are gains "A14 and A15 in `export.md`".
  - 3.4: the `crm/` modules gain `export`.
- **`docs/spec.md`:**
  - The decisions are C1 to C28, and the tags gain **E**.
  - "On every page" says the menu under your initials holds the theme, Export all data and signing out.
  - "Not in Accountable yet" loses "A timeline for an organization", and "Importing or exporting data" becomes "Importing data".
  - The index row for `organizations.md` gains R6, `activities.md` gains 2.1i, and `export.md` gets its row.

## Files that change

### Phase 1: the spec

The files above: `docs/specs/export.md` (new), `organizations.md`, `activities.md`, `users.md`, `records.md`, `design.md`, `platform.md` and `docs/spec.md`.

### Phase 2: the organization's timeline

**Backend**

- `backend/crm/activities.py`:
  - `list_activities(conn, contact_id=None, deal_id=None, organization_id=None)`. With `organization_id`, it keeps rows where the deal's `organization_id` or the contact's `organization_id` matches.
  - `_with_names()` already joins the contact and the deal, so the filter is one `or_()` on `db.contacts.c.organization_id` and `db.deals.c.organization_id`. One row per activity, so an activity linked to the organization both ways still shows once.
  - `list_route` takes `organization_id: int | None = None`.

**Frontend**

- `frontend/src/features/activities/api.ts`: `ActivityFilter` gains `organization_id`, and `useActivities` sends it. The query key stays `["activities", filter]`, so the refresh after every change (3.4) covers it.
- `frontend/src/features/activities/Timeline.tsx`:
  - `context` becomes `"contact" | "deal" | "organization"` in `Timeline` and `TimelinePanel`.
  - `TimelinePanel` takes an optional `organization: { id: number; name: string }`, fetches with `{ organization_id: id }` in that context, and passes `organization` on to `ActivityForm`.
  - The empty line comes from the context, with R6's words for an organization.
- `frontend/src/features/activities/TimelineEntry.tsx`: in the organization context, the entry's meta line links to both its contact and its deal, whichever it has. Today it shows only "the other one".
- `frontend/src/features/activities/ActivityForm.tsx`:
  - An optional `organization` prop, and `contacts` and `deals` items gain an optional `organization_id`.
  - With `organization` set, each picker shows an `<optgroup>` named after the organization and then "Everyone else", following `frontend/src/features/deals/DealForm.tsx:245`. Without it, the pickers are as today.
- `frontend/src/features/organizations/OrganizationPage.tsx`: `<TimelinePanel context="organization" id={org.id} organization={{ id: org.id, name: org.name }} defaults={{}} />` at the end of `record__main`, after the Deals panel.

### Phase 3: the export's backend

- `backend/crm/export.py` (new), in the order the code layout asks for (3.4):
  - **Columns:** one list per kind of `(heading, value from a row)` pairs (E3). Each reads the dicts returned by the existing queries: `organizations.list_organizations`, `contacts.list_contacts`, `deals.list_deals` and `activities.list_activities`. Those already carry the linked records' names and `created_by_name` and `updated_by_name`. Stage names come from `backend/crm/stages.py`, so they match the app.
  - **Values:** a small function per value type (E4): dates, times, money, yes or no, stage and status words. Then the formula guard (C28), applied to text only.
  - **Writing:** `csv.writer` over an `io.StringIO` with `lineterminator="\r\n"`, encoded `utf-8-sig` for the byte-order mark. The .zip uses `zipfile.ZipFile` over `io.BytesIO`. Both are the standard library: no new dependency.
  - **Rows for A14:** pick the listed records by id, in the order of the ids, skipping those that are gone.
  - **File names:** the team's date from `backend/clock.py` (`clock.today()`), so a test can fix it.
  - **Routes:**
    - `router = APIRouter(prefix="/export")`.
    - `POST /{kind}` with a Pydantic body `ExportIn(ids: list[int])`.
    - `GET ""`.
    - Both return a `Response` with the right media type (`text/csv; charset=utf-8`, `application/zip`) and `Content-Disposition: attachment; filename="…"`.
- `backend/crm/__init__.py`: add `export.router` to `routers`.

### Phase 4: the export's frontend

- `frontend/src/lib/api.ts`:
  - The request and its error handling move into one private function that both `api()` and a new `download()` use, so the token (3.6), the 401 that ends the session (U3) and the plain-English errors (A10) work the same.
  - `download(path, method, body)` returns `{ blob, filename }`, taking the name from `Content-Disposition`.
- `frontend/src/lib/saveFile.ts` (new): `saveFile(blob, filename)`. It makes an object URL, clicks a hidden `<a download>`, then removes the element and revokes the URL.
- `frontend/src/ui/DataTable.tsx`: an optional `handle` prop, a ref to `{ shownIds(): string[] }`, filled with `useImperativeHandle`. It returns `table.getRowModel().rows` ids: the same rows, in the same order, as the table draws. The page reads them when Export is pressed, so the filter and sort are never repeated elsewhere.
- `frontend/src/features/export/` (new):
  - `api.ts`: `useExportRows(kind)` (a mutation that posts the ids to A14 and saves the file) and `useExportAll()` (one that gets A15 and saves it). Neither changes data, so they mark themselves to skip the refresh after a change (`meta.skipRefresh`, `frontend/src/app/queryClient.ts`).
  - `ExportButton.tsx`: the secondary button (E1). It shows "Exporting" while pending and the toasts (E6) through `useToast` (`frontend/src/ui/Toaster.tsx`), with the noun from the page ("contact" or "contacts").
- `frontend/src/features/organizations/OrganizationsPage.tsx`, `frontend/src/features/contacts/ContactsPage.tsx`, `frontend/src/features/deals/DealsPage.tsx`: each passes a ref as the table's `handle` and puts `<ExportButton kind="contacts" noun={["contact", "contacts"]} shownIds={() => ref.current?.shownIds() ?? []} />` in `PageHeader`, before Add.
- `frontend/src/app/UserMenu.tsx`, and `userMenu.css` if the new group needs it: a `DropdownMenu.Item` "Export all data" with the Download icon, in its own group before "Sign out". Picking it closes the menu, runs `useExportAll`, and shows E6's toasts.

### Tests

The files in "Proof" below.

### Docs at the end

`docs/IDEAS.md` moves ideas 1 and 2 to "Done" once merged, and `docs/STATUS.md` gets a line for each phase.

### Files that stay as they are

- The database, the migrations and the sample data.
- The other record pages: the contact and deal timelines look and work as today.
- The dashboard and the pipeline.
- The security headers in the built app (`backend/web.py`), since a download needs no change to the content security policy.

## Order of work

1. **The spec**, as above. No code.
2. **The organization's timeline:** the backend filter and its tests, then the frontend and its unit tests, then its end-to-end tests. Running `npm run check:quick` after each part.
3. **The export's backend:** `export.py` and its tests, including the speed test.
4. **The export's frontend:** `download` and `saveFile`, the table's handle, `ExportButton` on the three tables, the menu item, then their unit tests and the end-to-end tests.
5. **Checks and proof:**
   - The accessibility checks.
   - `ui-check` on Organizations, Contacts and Deals, an organization's page and the open user menu, in light and dark mode.
   - The by-hand checks under `npm start`.
   - `npm run check`.
   - `docs/STATUS.md`.

## Risks

- **The export doesn't match what the table shows.** If the page worked out the rows itself, its search, filter or sort could drift from the table's. So the ids come from the table's own row model, through the handle. A unit test checks them after a search and a sort, with empty values last (T1), and an end-to-end test compares the file with the names on screen.
- **The content security policy blocks the download.** It allows scripts and connections only to the app and Supabase (3.7). Saving a Blob through `<a download>` is a download rather than a request the policy covers, and the fetch goes to the app's own `/api`. Checked by hand under `npm start` with the console open (N7).
- **Formula injection** (C28): a unit test for each character that starts a formula, and one that numbers are left alone.
- **Accents garbled in Excel:** the byte-order mark (E4), checked by a test of the file's first bytes and by opening a file by hand.
- **An activity counted twice, or missed:** an activity can be linked to an organization through its contact and its deal. The filter is one `WHERE` with an `OR`, which returns each activity row once. Tests cover a contact only, a deal only, both at the same organization, and each at a different one.
- **The timeline's entries look wrong on an organization's page:** today an entry links only to "the other" record. In the organization context it links to both, tested in `Timeline.test.tsx`.
- **End-to-end tests that pass only on some days or on a fast machine** (`AGENTS.md`):
  - The expected timeline and export rows are worked out from the API, never written in from today's sample data.
  - Each step waits for what it needs on the page, such as the download event or the toast, not for a set time.
- **A POST that reads:** A14 is a POST only so that hundreds of ids fit, which they might not in an address. It writes nothing, and the test that every route needs a sign-in (`backend/tests/test_open_routes.py`) covers it.

## Proof

### Unit tests: backend (pytest)

- `backend/tests/test_activities_api.py`, the `organization_id` filter:
  - an activity on the organization's contact, on its deal, on both, and a stage change on its deal all show, once each;
  - one on a contact here and a deal at another organization shows for both organizations;
  - activities of other organizations don't show;
  - after a contact moves organization, their activities follow;
  - an unknown id gives `[]`.
- `backend/tests/test_export.py` (new):
  - Each kind's heading row, exactly as E3, and a record's values in each column.
  - A14:
    - the order of the ids is kept;
    - ids that are gone are skipped;
    - `{"ids": []}` gives the heading row only;
    - an unknown kind is 404.
  - The file starts with the byte-order mark and ends its lines with CRLF.
  - C28:
    - text starting with `=`, `+`, `-`, `@`, a tab or a carriage return gets a `'`;
    - text with those characters later on doesn't;
    - numbers never do.
  - E4:
    - a date, a time in the team's time, an amount and a probability;
    - a stage, a status and a type in words;
    - done as Yes or No;
    - an empty field left empty.
  - Linked records by name and ID, and Added by, Added on, Last changed by and Last changed on, with the name empty for a sample record no one is known to have added (C24).
  - `Content-Disposition` names `accountable-contacts-<date>.csv` and `accountable-<date>.zip` with the clock fixed.
  - A15:
    - the .zip holds the four files, each with every record of its kind;
    - stage changes are in `activities.csv`;
    - each file is in E2's order.
- `backend/tests/test_speed.py`: A14 with every contact, and A15, each answer in under 100ms with the sample data (N5).
- `backend/tests/test_open_routes.py`: unchanged. It lists every route, so A14 and A15 must answer 401 without a sign-in.

### Unit tests: frontend (Vitest)

- `frontend/src/lib/api.test.ts`, `download`:
  - it sends the token;
  - it returns the blob and the name from `Content-Disposition`;
  - a 401 ends the session;
  - an error gives the API's plain-English `detail`.
- `frontend/src/lib/saveFile.test.ts` (new): it clicks an `<a download>` with the name, then removes it and revokes the URL.
- `frontend/src/ui/DataTable.test.tsx`: the `handle`'s `shownIds()` after a search, and after a sort each way with empty values last.
- `frontend/src/features/export/ExportButton.test.tsx` (new):
  - it posts the ids the table shows, in order;
  - "Exporting" shows while pending, and the button can't be pressed;
  - the toast says "Exported 1 contact" and "Exported 40 contacts";
  - a failure shows the error toast and saves nothing.
- `frontend/src/app/UserMenu.test.tsx`:
  - "Export all data" is in the menu, before "Sign out";
  - it's reached with the arrow keys and picked with Enter;
  - it shows "Exported all data".
- `frontend/src/features/activities/ActivityForm.test.tsx`:
  - with `organization`, the pickers group the organization's contacts and deals first, then "Everyone else";
  - without it, they're as before;
  - saving with neither picked shows the link message.
- `frontend/src/features/activities/Timeline.test.tsx`: in the organization context, an entry links to its contact and its deal.
- `frontend/src/features/organizations/OrganizationPage.test.tsx`:
  - the Timeline panel comes after Deals;
  - "Log activity" opens the form with no contact or deal picked;
  - the empty line shows for an organization with no activity.
- `OrganizationsPage.test.tsx`, `ContactsPage.test.tsx` and `DealsPage.test.tsx`: the Export button sits in the header row before Add.

### End-to-end tests (Playwright)

- `e2e/organizations.spec.ts`:
  - An organization's timeline shows the entries `GET /api/activities?organization_id=` returns, in its order, each linking to its contact and deal.
  - Logging a call from the organization's page, picking one of its contacts, shows it on the organization's timeline and the contact's.
  - Mark done works there.
- `e2e/export.spec.ts` (new):
  - On Contacts, search and pick a status filter, then Export. The download (`page.waitForEvent("download")`) is named `accountable-contacts-<date>.csv`, with the team's date from `GET /api/me`. Its Name column lists the table's names, in the table's order.
  - Sorting by a column and exporting again follows the new order.
  - Organizations and Deals each export.
  - "Export all data" from the user menu downloads `accountable-<date>.zip`, starting with `PK`, and shows its toast.
- `e2e/accessibility.spec.ts`: axe on an organization's page with its timeline, the activity form open there, and the user menu open, in light and dark mode.
- `e2e/keyboard.spec.ts`: Export reached and pressed by keyboard on the Deals page.

### By hand

- `npm start`, signed in with Supabase:
  - Export on a table, and "Export all data", both download with the console empty under the content security policy.
  - The organization's timeline works.
- Open an exported file in a spreadsheet (Numbers or Google Sheets, and Excel if there's one to hand), and check:
  - accented names read right;
  - amounts sum as numbers, and dates sort as dates;
  - a phone number starting with `+` shows as text.
- `ui-check` on Organizations, Contacts and Deals, an organization's page, and the open user menu, in light and dark mode, against the `brand` skill and the spec.

### Success criteria

| Criterion | Proved by |
|---|---|
| 1. Every activity on its contacts and deals, newest first, with both links | `test_activities_api.py`, `Timeline.test.tsx`, `e2e/organizations.spec.ts` |
| 2. An activity across two organizations shows on both, once each | `test_activities_api.py` |
| 3. The timeline follows today's links | `test_activities_api.py` |
| 4. Log, Edit, Delete and Mark done; logging starts with no link and lists the organization's first | `ActivityForm.test.tsx`, `OrganizationPage.test.tsx`, `e2e/organizations.spec.ts` |
| 5. A table's Export downloads exactly the rows shown, in order, with every field | `DataTable.test.tsx`, `ExportButton.test.tsx`, `test_export.py`, `e2e/export.spec.ts` |
| 6. "Export all data" downloads the four files with every record | `test_export.py`, `UserMenu.test.tsx`, `e2e/export.spec.ts` |
| 7. Accents, numbers and dates right in a spreadsheet | `test_export.py` (byte-order mark, formats), by hand |
| 8. No cell runs as a formula | `test_export.py` |
| 9. The same under `npm start`, with a clean console | By hand |
| 10. Keyboard, accessibility in both modes, `npm run check` passing | `e2e/accessibility.spec.ts`, `e2e/keyboard.spec.ts`, `npm run check` |

## Found during the build

- `frontend/src/test/api.ts`: `stubApi` sends a `Response` as it is, and a new `fileReply` makes one for a file with its `Content-Disposition`, so the export's tests can stand in for the API's files.
- `frontend/src/test/savedFiles.ts` (new): `captureSavedFiles()` stands in for the browser saving a file, which jsdom can't, and returns the names saved.
- `ExportButton` takes the table's handle itself (`table={tableHandle}`) rather than a `shownIds` function, so each page writes one prop. `DataTable.tsx` exports the `TableHandle` type for it.
- `frontend/src/features/export/api.ts` marks both exports as refreshing nothing with an empty query key, which matches every query.
- `backend/crm/export.py` holds its kinds in a small dataclass, with activities in it for the .zip only: A14 answers 404 for `activities`.
- `backend/tests/test_speed.py`: its timing helper now takes any call, so the POST of A14 is timed like the GETs. `test_search.py` still uses it unchanged.
- `frontend/src/app/userMenu.css`: only a comment, now saying four groups.
- After the review: Export's section in `docs/specs/export.md` is 2.10, since 2.9 is Search's. `ExportButton` has a `disabled` prop, set by each page until its list has loaded (E1), tested in `ContactsPage.test.tsx`. `saveFile` revokes the object URL after a second, not at once, so Safari doesn't cancel the download.
- Leading tabs and carriage returns can't be saved through the API (it trims them), so C28's test for those two calls the guard directly.
- After the second review (nits): `UserMenu.tsx` ignores "Export all data" while its export is on its way, tested in `UserMenu.test.tsx`, and E6 in `docs/specs/export.md` says so. `rows_route` in `backend/crm/export.py` takes its kinds from `KINDS` (404 for `activities` or an unknown kind) rather than repeating the list. `download` in `frontend/src/lib/api.ts` no longer invents a filename when `Content-Disposition` has none (the API always sends one).
