# Spec: Accountable

This file describes Accountable as it is today: the problem it solves, what it does and how it's built. Read it first. A change updates this file on its own branch, so that once the change is merged, this file still describes the whole product with that change in it. Each change's intent and plan are kept in `docs/changes/<branch name>/`. They record how the product got here; this file says what it is.

The look follows the `brand` skill and section 4. The stack is in `docs/TECH_STACK.md`.

Each requirement has an ID. The decisions are **C1** to **C13**. The other requirements carry a bold tag such as **2.1c**, **D1**, **T2**, **R3**, **P4**, **N5** or **A6**. Sections that hold one requirement or a design (2.6, 3.1, 3.2, 3.4 and 4.1 to 4.7) use their section number. Code, tests and past plans cite these IDs, so they aren't reused or renumbered. A new requirement takes the next free ID in its section.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

**Who uses it:** one salesperson, on their own computer, every day. The rest of the sales team joins later. No other systems are involved.

**Five sections:**

| Section | What it's for |
|---|---|
| Dashboard | The landing page: how sales are going at a glance, and the follow-ups that are due |
| Organizations | The companies we do business with, each with its contacts and deals |
| Contacts | The people we deal with, including leads and customers, each with a timeline |
| Deals | The potential sales, each with its stage, value, close date and timeline |
| Pipeline | The deals as cards on a board, one column per stage, moved by dragging |

**Four kinds of record** (fields in 2.1):

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with, usually at an organization, with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal:** a potential sale, with an organization and a main contact, moving through six stages: New, Qualified, Proposal, Negotiation, Won and Lost.
- **Activity:** a note, call or email that happened, or needs to happen, with a contact, a deal or both, with an optional follow-up date. Stage changes are recorded as activities too (C5).

## Decisions

These decisions shape the requirements below, each with its reason. The technical ones are also in `docs/TECH_STACK.md`.

- **C1. The fonts are bundled.** The brand fonts come from Google Fonts, but Accountable works offline (N3). So they ship with the app through the `@fontsource` packages (Instrument Sans, Instrument Serif and JetBrains Mono), and nothing is fetched at runtime.
- **C2. Text uses darker shades of the brand colours.** Several brand colours fail WCAG AA contrast. White text on Cerulean is 3.96:1 and on Raspberry 3.62:1, below the 4.5:1 that normal text needs, and Sea Green (1.89:1) and Marigold on white fail the 3:1 that thin chart lines and icons need. So the full brand colours are kept for fills (bars, areas, badges and card accents), and text, thin lines and icons use the darker text shades in 4.2. Badges and buttons with white text use the darker `--cerulean-text` and `--raspberry-text` as their fill, because at badge and button sizes white text needs 4.5:1 too (large text means 18.66px bold or 24px).
- **C3. Six stages share five brand colours.** The brand gives five colours in a fixed order, the pipeline has six stages, and Raspberry means "alert". So the open stages take the brand order (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean), Won is Midnight, Lost is a neutral grey, and Raspberry is kept only for late, overdue and delete.
- **C4. Each deal remembers the furthest stage it reached.** The funnel shows how much value reaches each stage, lost deals included, which needs each deal's history. So each deal stores a `furthest_stage` (the highest open stage, or Won, it has ever been at), updated on every stage change. The funnel counts deals created in the last 12 months.
- **C5. Stage changes are system activities.** The "Moved from Proposal to Negotiation" entries appear by themselves. They are activities of a fourth, system type, `stage_change`, linked only to the deal. They can't be edited or deleted on their own, and they go when the deal is deleted.
- **C6. In the edit form, the probability saved is the one kept.** When the stage is changed in the edit form, the probability field updates to the new stage's usual value as soon as the stage is picked, and it can be typed over before saving. What's saved is kept, and a probability set by hand stays until the stage changes again.
- **C7. One close date with two labels.** The close date is the expected date while a deal is open and the actual date once it's won or lost. It's one field, labelled "Expected close" or "Closed on" depending on the stage. Moving a deal from Won or Lost back to an open stage leaves the date as it is.
- **C8. The one command checks what it needs.** `npm run dev` needs Node and uv, which someone non-technical may not have. `docs/STATUS.md` lists the two installs with links, for Mac, Linux and Windows, and `npm run dev` checks for both and says plainly what's missing.
- **C9. Sample dates are relative.** Fixed dates would make every follow-up overdue a month later. So the seed builds every date relative to the moment it runs, and dates nothing after that moment.
- **C10. A deal's main contact can belong to another organization.** It's allowed, but the deal's own organization's contacts are listed first in the picker.
- **C11. The pipeline takes the full width.** Six 260px columns don't fit a laptop screen: at 1440px wide, Won and Lost would fall off the right edge. So on the pipeline page the sidebar shrinks to an icon rail and the columns stretch to fill the width, with Won and Lost a little narrower (P1).
- **C12. The sample data is big enough for monthly charts.** With a handful of closed deals, most months would have 0 or 1 of each. So there are 60 deals: 18 open, 24 won and 18 lost, spread over the 12 months (2.6).
- **C13. Colour never identifies a stage on its own.** Coral and Marigold are hard to tell apart, and those two stages sit side by side; the lighter brand colours are faint on white. So every mark in a stage colour also carries the stage's name, as a label, a pill or a key beside it.

## 1. Scope

Accountable runs for one person on their own computer, with no internet connection, on Mac, Linux and Windows. It's in light mode, for a desktop or laptop screen 1280px wide or more. It has the five sections, the four kinds of record, sample data, one command to start it and one to reset it.

**Not in Accountable yet:**

- Sign-in, user accounts, several people sharing the same data, or a record of who did what
- Reaching Accountable from anywhere but the computer it runs on
- Dark mode
- A layout for phones
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields
- Changing the pipeline stages
- Importing or exporting data
- A timeline for an organization
- Database migrations: a change that adds a column needs `npm run seed` to rebuild the database

## 2. Requirements

### 2.1 Records

**2.1a** The four records, with required fields in bold:

| Record | Fields (required in bold) | Links |
|---|---|---|
| Organization | **name**, website, industry, notes | has many contacts and deals |
| Contact | **name**, email, phone, job title, status (lead, qualified or customer; lead by default) | optional organization |
| Deal | **name**, **stage**, **value** (whole US dollars, 0 or more), probability (0 to 100), close date, position in its column, furthest stage | optional organization, optional main contact |
| Activity | **type** (note, call or email), **description**, **date**, follow-up date, done | a contact, a deal, or both (at least one) |

**2.1b** Every record also has `created_at` and `updated_at`, set when it's created and when it's changed.

Field rules:

- **2.1c** Website and email are checked for a sensible format only when they're filled in.
- **2.1d** Industry is free text, with the industries already in use offered as suggestions.
- **2.1e** A new deal's probability is the usual one for its stage: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **2.1f** Activities logged from a contact page start linked to that contact, and from a deal page to that deal and its main contact. Either link can be changed or cleared, as long as one remains.
- **2.1g** A won or lost deal's close date is the day it closed, so it's required and can't be after today: "A won or lost deal needs the day it closed." and "A won or lost deal can't close after today." A deal created at Won or Lost with no date still gets today (2.2.2). An open deal's expected close date can be blank or any day. This way every closed deal counts on the dashboard.

### 2.2 Stage changes

Whenever a deal's stage changes, whether by drag or in the edit form:

- **2.2.1** Its probability becomes the new stage's usual one (see C6 for the edit form).
- **2.2.2** If the new stage is Won or Lost, its close date becomes today. In the edit form the date fills in with today when Won or Lost is picked, and can be typed over before saving, as the probability can (C6).
- **2.2.3** Its `furthest_stage` is updated.
- **2.2.4** A `stage_change` activity is added, dated now, reading "Moved from Proposal to Negotiation".
- **2.2.5** It goes to the bottom of its new column, unless it was dropped at a particular place.

**2.2.6** Creating a deal isn't a stage change. It adds no stage-change entry, and its `furthest_stage` starts at its own stage, or at New for a deal created at Lost.

### 2.3 Deletes

**2.3a** Deleting always asks first, in a dialog that names the record and says what happens to what it's linked to, with the counts, for example: "Delete Northwind Ltd? Its 4 contacts and 2 deals will be kept, with no organization."

- **2.3b Organization:** its contacts and deals are kept, with no organization.
- **2.3c Contact:** activities linked only to it are deleted. Activities also linked to a deal are kept, linked to the deal only. Deals it's the main contact for are kept, with no main contact.
- **2.3d Deal:** activities linked only to it, including its stage changes, are deleted. Activities also linked to a contact are kept, linked to the contact only.
- **2.3e Activity:** just the activity.

### 2.4 Sections

**Dashboard**, the landing page at `/`:

- **D1** Revenue won: the total won in the last 12 months as the page's largest figure, with the number of deals won and the win rate (won ÷ (won + lost), by count). Beside it, revenue won this month with the change on last month, and the monthly average.
- **D2** Line chart: the running total of revenue won over the last 12 months, by close date, one point per month. Each point's tooltip gives that month's revenue and the total so far.
- **D3** Open pipeline: one bar split by open stage, each part sized by its value, and under it a shorter bar on the same scale split by expected revenue (the sum of value × probability over open deals). The totals sit at the right of each bar. A key under them gives each stage's deal count, usual probability and expected revenue.
- **D4** Funnel: the value of deals that reached each stage, New through Won, for deals created in the last 12 months, drawn as one bar per stage joined by bands, with the share that carried on to the next stage.
- **D5** Bar chart: deals closed per month for the last 12 months, won above a centre line and lost below it.
- **D6** Follow-ups: a column down the right of the page with the number overdue as a Raspberry badge in its heading. Activities with a follow-up date that aren't done, in three groups (Overdue, Today and Coming up), soonest first, each with a "Mark done" checkbox. A "Log activity" button under the list opens the activity form in a side panel.
- **D7** Recent activity: the 10 newest activities of any type, across the full width in two columns, each linking to its contact or deal.
- **D8** The 12 months: every figure for the last 12 months covers this calendar month and the 11 before it. Closed deals count by close date, from the first day of the earliest month up to today, and the funnel counts deals by the day they were created.
- **D9** Mark done: the box pulses while the change saves and ticks once it's saved (N4). The follow-up then stays in the list, struck through, for about a second and fades out, and a toast says "Marked done: Call Dana about the revised quote" with an Undo that brings it back. Keyboard focus moves to the next follow-up. If the save fails, the box stays unticked and the error shows.

**Organizations, Contacts and Deals** tables:

- **T1** A search box that matches as you type (case-insensitive, on the text columns), sortable columns (click a heading to sort ascending, again for descending, with empty values last both ways), an "Add" button, and Edit and Delete on each row.
- **T2** Clicking a row's name opens the record.
- **T3** Organizations: name, industry, website, number of contacts, number of deals, open deal value.
- **T4** Contacts: name, organization, job title, email, phone, status. A status filter (All, Lead, Qualified, Customer) sits next to the search and combines with it.
- **T5** Deals: name, organization, main contact, stage, value, probability, close date. A late deal (open, with a close date before today) shows a "Late" badge and its date in Raspberry.
- **T6** The search, sort and filter are kept in the URL, so a refresh keeps them.

**Record pages:**

- **R1** Organization (`/organizations/:id`): its details with Edit and Delete, then its contacts and its deals as compact tables, each with an "Add" that starts the new record linked to this organization.
- **R2** Contact (`/contacts/:id`): details, organization (linked), deals they're the main contact for, and the timeline with "Log activity".
- **R3** Deal (`/deals/:id`): details including stage, value, probability, expected revenue and close date (with the Late badge when late), organization and main contact (linked), and the timeline with "Log activity".
- **R4** Timeline: newest first by date. Each entry shows its type icon, description, date, links to the other record when it has both, its follow-up date and done state, and Edit and Delete, except for stage changes.

**Pipeline** (`/pipeline`):

- **P1** Six columns in stage order, all visible on a screen 1280px wide or more: the sidebar shrinks to an icon rail on this page, the four open columns share the width equally, and Won and Lost are about four-fifths as wide.
- **P2** A board summary above the columns shows the open total value, the expected revenue, and the late deals' count and value in Raspberry text.
- **P3** Each open column's header shows the stage as a pill, the number of deals, the total value, the expected revenue, and a thin bar showing the column's share of the open value. Won and Lost show their count and value only.
- **P4** Cards in open columns show the deal name, organization, value, close date, probability (with a short bar in the stage colour) and expected revenue. Late cards carry the Late badge and their date in Raspberry text.
- **P5** Won and Lost list their deals as compact rows (name, organization, value and close date), in their column order like any other column (the sample data starts them newest first). The first 10 show, and "Show all 24" expands the list. Rows are dragged and dropped like cards.
- **P6** Drag a card to any place in any column. The figures update straight away, the move is saved in the background, and if the save fails the card goes back and a message says so. Moves are saved one after another, in the order they were made, so a failed move undoes only itself.
- **P7** A "+" in each column header opens the new deal form with that stage set. The new card goes at the bottom of the column.
- **P8** Clicking a card, or pressing Enter on it, opens the deal page.

### 2.5 Non-functional requirements

- **N1 Start:** `npm run dev` checks for Node 24 or later and uv (C8), installs what's missing, and checks that ports 8000 and 5173 are free, saying what's wrong and how to fix it if not. It then starts the backend on port 8000 and the frontend on port 5173, opens nothing by itself, and prints the address once both answer. Ctrl+C stops both. A new database is filled with sample data on first start; an existing one, even an empty one, is left as it is.
- **N2 Reset:** `npm run seed` replaces all data with fresh sample data, even while the app is running.
- **N3 Offline:** nothing is loaded from the internet at runtime, including fonts.
- **N4 Persistence:** every change is saved to SQLite before the screen shows it as done, except pipeline moves, which show first and roll back on failure.
- **N5 Speed:** with the sample data, each API call answers in under 100ms locally and each screen is ready in under 500ms.
- **N6 Keyboard:** every action works by keyboard. Focus is always visible. Dialogs trap focus, close with Escape and return focus to where it was. Pipeline cards can be moved with the keyboard (Space to pick up, arrows to move, Space to drop, Escape to cancel), and a screen reader hears where the card is picked up, moved and dropped. Every field has a visible label, and errors are linked to their field.
- **N7 Errors:** the browser console has no errors or warnings in normal use.
- **N8 Tests:** `npm test` runs the backend tests (pytest) and the frontend unit tests (Vitest), each failing below 80% coverage, then the end-to-end tests in Google Chrome (Playwright), stopping at the first suite that fails. The tests use a database of their own and start their own API and web app on ports 8001 and 5174, so they work while `npm run dev` is running. A stray `test.only` or `it.only` fails the run.
- **N9 Checks:** `npm run check` runs Prettier, ESLint (the recommended TypeScript, React Hooks and accessibility rules), ruff format, ruff check, tsc, ty and gitleaks, then everything `npm test` runs. It runs them all even after one fails, ends with a summary, and fails if any of them failed. No function has a cyclomatic complexity over 15. gitleaks scans every commit on every branch and the files on disk, allowing only the git-ignored `.env`. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting.
- **N10 Hooks:** a git pre-commit hook, run by lefthook and set up by `npm install`:
  - It formats the staged files with Prettier and ruff format, and stages the result.
  - It runs ESLint and ruff check on the staged files, tsc and ty across the frontend and backend, and gitleaks on the staged changes. gitleaks allows nothing here, not even `.env`, since a staged `.env` would be committed.
  - It leaves out the tests so that it stays quick, and runs every job even after one fails.

  Claude Code has two hooks of its own:
  - When it finishes a turn, it runs `npm run check:quick`. If that fails, Claude is sent the failed checks' output and kept working, once a turn.
  - It can't edit `.env`, either with its file tools or with any shell command that names `.env`.

- **N11 CI:** GitHub Actions runs one job, `check`, on every push to any branch, with no secrets:
  - First it scans every commit on every branch with gitleaks, redacting what it finds, so a leaked secret fails the run straight away.
  - Then it runs `npm run check` on Ubuntu, with the Google Chrome already on GitHub's runner.
  - If `npm run check` fails, it uploads Playwright's HTML report with the run.

### 2.6 Sample data

20 organizations across at least 6 industries; 40 contacts, roughly a third at each status, most with an organization; 60 deals: 18 open across every open stage, 24 won and 18 lost spread over the past 12 months so that every month has some of each, several open deals expected to close in the next three months and 3 running late; and 80 notes, calls and emails, plus the stage changes that match each deal's history, with about 5 follow-ups due in the next week and 4 overdue. Names, companies and amounts read as real business data, ranging from $2,000 to $150,000. The records come from the mockup's data (`docs/mockups/shared/data.js`), so the app's figures match the mockup's, and every date is relative to the moment the seed runs (C9).

## 3. Technical design

### 3.1 Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (core and sortable), which includes keyboard dragging |
| Forms and validation | React Hook Form with Zod |
| Dialogs, menus and popovers | Radix UI primitives |
| Icons | Lucide |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, SQLite |
| Running both at once | `concurrently` |

### 3.2 Database

Tables `organizations`, `contacts`, `deals` and `activities`, with the fields in 2.1. Foreign keys are `ON DELETE SET NULL` (contact and deal to organization, deal to main contact, activity to contact and to deal). Deleting a contact or deal first deletes the activities that would be left with no links, in the same transaction. `deals.position` is an integer within its stage; a move renumbers the column it leaves and the column it joins. Money is a whole number of dollars. Dates and times are stored in date columns and sent as ISO strings. Stage-change activities also store `from_stage` and `to_stage`, which give the timeline's arrow its stage colour.

The database is set by the `DATABASE_URL` setting, which defaults to a SQLite file at `data/accountable.db`. Moving to Postgres later is then a change of setting, and the tests point it at a database of their own.

### 3.3 API

JSON under `/api`. Lists return everything, since the data is small; tables search and sort in the browser.

| ID | Method and path | Purpose |
|---|---|---|
| A1 | `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Organizations, with counts and open value in the list |
| A2 | `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | Contacts, with organization name |
| A3 | `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Deals, with organization and contact names; PATCH applies the rules in 2.2 |
| A4 | `POST /deals/{id}/move` with `{stage, index}` | Pipeline move to a place in a column |
| A5 | `GET /activities?contact_id=&deal_id=`, `POST /activities`, `PATCH/DELETE /activities/{id}` | Timelines and logging; stage changes refuse PATCH and DELETE with 409 |
| A6 | `GET /{kind}/{id}/delete-impact` | The counts for the delete dialog |
| A7 | `GET /dashboard` | Every dashboard figure in one response |
| A8 | `GET /health` | `{"ok": true}` when the API is running |
| A9 | `POST /_test/reset` | Restores the sample data for the end-to-end tests. It exists only when the tests start the API with `ACCOUNTABLE_TEST_RESET=1`, and returns 404 otherwise |

**A10** Errors return `{"detail": "..."}` in plain English: 404 for a missing record, 422 for a bad field (with an `errors` list giving each field's message), and 409 for an edit or delete of a stage change.

### 3.4 Code layout

The code is grouped by business area, not by technical layer, so each area can grow, and new ones can be added, without touching the others.

- **Backend** (`backend/`): the shared plumbing (the app, settings, database, clock, errors and sample data) at the top, and the CRM in `backend/crm/`: one module per record (`organizations`, `contacts`, `deals`, `activities`), plus `stages` (the stage rules in 2.2, with no database), `dashboard` and `fields` (the field types the records share). Each record's module holds its Pydantic models, its queries and its routes, in that order. Queries are plain functions that take a connection, so the seed or a later area can call them without going through HTTP. A later area, such as the ERP, gets its own package beside `crm/`.
- **Frontend** (`frontend/src/`): `app/` is the shell and routes, `ui/` the brand components used across screens, `lib/` the shared code that isn't visual, `styles/` the tokens, fonts and base styles, and `features/<area>/` everything for one area: its pages, forms, components, API hooks and logic. A feature can use another feature's exports (the pipeline opens the deal form). Code moves into `ui/` or `lib/` once a second feature needs it.
- **API paths stay flat** (`/api/deals`, and later `/api/invoices`). They don't mirror the folders.
- **Server data:** after any change, every query refreshes, except the record that was just deleted.
- **The one command** is `scripts/dev.mjs`, written with Node's built-ins only, because it runs before `npm install`. `scripts/check.mjs` runs the checks in N9. `lefthook.yml` and `.claude/hooks/` hold the hooks in N10, and `.github/workflows/ci.yml` is the CI in N11. The commands are npm scripts in the root `package.json`, so they work the same on Mac, Linux and Windows.

## 4. Design

The design is option B in `docs/mockups/` (`option-b-dashboard.html` and `option-b-pipeline.html`, with a screenshot of each). Options A and C are kept there for reference. Where this section and the mockup differ, this section wins.

### 4.1 Principles

Calm and quick to read. White panels on a pale page, Midnight ink, and colour used for meaning (stages, late, money won), not decoration. Numbers line up and are easy to compare. Every screen answers one question first: the dashboard "how are sales going", a table "where is it", a record "what's happening with it", the pipeline "what's moving".

### 4.2 Colour tokens

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, tables, dialogs |
| `--ink` | `#073B4C` Midnight | Text, headings, Won stage |
| `--ink-muted` | `#4F6E79` | Secondary text, column headings, axis labels |
| `--line` | `#E1E8EA` | Table row dividers and chart gridlines only (panels have no outline) |
| `--sea-green` | `#06D6A0` | Primary fills: main button, New stage, won revenue |
| `--sea-green-text` | `#037A5C` | Sea Green text, links, thin lines |
| `--marigold` | `#FFC145` | Qualified stage fills |
| `--marigold-text` | `#8A5D00` | Marigold text and thin lines |
| `--coral` | `#F78C6B` | Proposal stage fills |
| `--coral-text` | `#B04A2C` | Coral text and thin lines |
| `--cerulean` | `#118AB2` | Negotiation stage, information |
| `--cerulean-text` | `#0E7396` | Cerulean text, focus ring |
| `--raspberry` | `#EF476F` | Late, overdue and delete fills |
| `--raspberry-text` | `#C42A50` | Late and overdue text, form errors |
| `--lost` | `#9DB0B6` | Lost stage |
| `--strip` | `#E6ECEE` | Pipeline columns, avatar circles |
| Stage tints | New `#CDF7EC`, Qualified `#FFEFCC`, Proposal `#FDE2D9`, Negotiation `#CFE8F0` | The funnel's bands between stages |

Buttons and badges on Sea Green, Marigold and Coral use Midnight text. On Midnight (the Won pill) they use white text. White text on Cerulean or Raspberry passes AA only as large text (18.66px bold or 24px), so badges and buttons with white text use the darker `--cerulean-text` and `--raspberry-text` as their fill: the Negotiation pill, the Lead badge, the Late badge and the delete button (C2). Gradients appear only as a faint fill under the revenue line. A stage colour never appears without the stage's name beside it (C13).

### 4.3 Type

Instrument Sans for everything except: JetBrains Mono for money, percentages, dates in tables and counts, with tabular figures so columns line up; and Instrument Serif for the one accent line on the dashboard ("Good morning. Here's where sales stand.").

| Style | Size / weight |
|---|---|
| Page title | 28px / 600 |
| Section title | 18px / 600 |
| Hero figure (revenue won on the dashboard) | 52px / 500, JetBrains Mono |
| Headline figure (beside the hero, pipeline column totals) | 22 to 24px / 500, JetBrains Mono |
| Summary figure (pipeline board summary) | 18px / 500, JetBrains Mono |
| Body and table text | 14px / 400 |
| Label, column heading | 12px / 600, `--ink-muted` |

Money shows with its currency as `$48,500` in full in tables, forms and the dashboard's hero figure, and as `$1.2M` or `$48.5K` on charts and the other headline figures, with the full amount in a tooltip. The dashboard says once, at the right of its header, that all amounts are in US dollars.

### 4.4 Layout

- A fixed sidebar 232px wide on the page background: the Accountable logo and wordmark, then Dashboard, Organizations, Contacts, Deals and Pipeline, each with a Lucide icon, and today's date at the bottom. The current section has a white pill with `--sea-green-text` text.
- On the pipeline page the sidebar is a 72px icon rail: the logo and the five icons, each with its name as a tooltip and as its accessible label.
- The content area has 32px padding and a maximum width of 1440px, except the pipeline, which uses the full width with 24px padding.
- The dashboard sits on a 12-column grid with 16px gaps.
- Each page starts with a header row: title on the left, the primary action ("Add deal") on the right.
- Panels have 12px rounded corners, 24px padding, no outline, and a very soft shadow (`0 1px 2px rgba(7,59,76,.06)`). Spacing follows a 4px grid.
- Any other address shows "Page not found" with a link to the dashboard.

### 4.5 Components

- **Buttons:** primary is Sea Green with Midnight text; secondary is white with Midnight text; destructive is `--raspberry-text` with white text and only appears in delete dialogs. All are 36px high with 8px corners.
- **Stage badge:** a pill in the stage colour with its name, used in tables, record pages, the deals list and the pipeline column headers.
- **Status badge:** Lead in `--cerulean-text`, Qualified in Marigold, Customer in Sea Green.
- **Late badge:** "Late" on `--raspberry-text` with white bold text, plus the date in `--raspberry-text`.
- **Tables:** white panel, 44px rows, row dividers in `--line`, a sort arrow next to the sorted heading, numbers right-aligned in JetBrains Mono. Row actions (Edit, Delete) are icon buttons with labels for screen readers, always visible but quiet until the row is hovered or focused.
- **Search:** a field with a search icon at the top left of each table, placeholder "Search deals".
- **Forms:** open in a side panel 480px wide from the right, so the table stays in view. Labels sit above fields; required fields are marked "Required" next to the label rather than with an asterisk. Save is the primary button; Cancel and Escape close it. Errors appear under the field in `--raspberry-text`.
- **Delete dialog:** centred, title "Delete Northwind Ltd?", the plain-English consequences from 2.3, and the buttons "Cancel" and "Delete organization". Focus starts on Cancel.
- **Toasts:** bottom right, for "Deal saved", "Contact deleted" and for failures ("Couldn't save the move. The deal is back where it was."). A toast can carry one action, such as the Undo after Mark done (D9).
- **Tooltips:** open on hover and on keyboard focus. A short amount, a date or a pipeline strip part that has one is a button, so it can be reached with Tab, styled to look like the text it holds.
- **Focus:** a 2px `--cerulean-text` ring with 2px offset on every focusable element.
- **Empty states:** one plain line and the add action, for example "No contacts match 'zeta'." or "No activity yet. Log a call, email or note."

### 4.6 Screens

**Dashboard**

```
┌──────────────────────────────────────────────────────────────────────┐
│ Dashboard                                       All amounts in US    │
│ Good morning. Here's where sales stand. (Serif)  dollars             │
├─────────────────────────────────────────────┬────────────────────────┤
│ Revenue won in the last 12 months  Won this │ Follow-ups  [4 overdue]│
│ $664,000  (hero)                   month    │ Overdue                │
│ 24 deals won. 57% of the 42 ...    $96,000  │ [ ] Call Dana ...  late│
│                                    Monthly  │ Today                  │
│ running total, line + soft area    average  │ [ ] Agree terms ...    │
│ ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾  │ Coming up              │
├─────────────────────────────────────────────┤ [ ] Send proposal ...  │
│ Open pipeline                      18 deals │                        │
│ Value    [New|Qualified|Proposal|Negot.] $  │                        │
│ Expected [N|Q|Prop |Negot.]              $  │                        │
│ key: stage, deals at %, expected            │ Log activity           │
├──────────────────────────────┬──────────────┴────────────────────────┤
│ Funnel, last 12 months       │ Deals closed by month                 │
│ ▌▒▒▌▒▒▌▒▒▌▒▒▌  New → Won     │ won above the line, lost below        │
├──────────────────────────────┴───────────────────────────────────────┤
│ Recent activity: 10 newest, in two columns                           │
└──────────────────────────────────────────────────────────────────────┘
```

Chart details: gridlines in `--line`, axis labels in `--ink-muted` 12px, tooltips as small white panels with the full amount, no legend where a direct label will do. The running-total line is drawn in `--sea-green-text` at 2px so it passes contrast, with a point per month and the latest total labelled, over a Sea Green area at 15% opacity. The pipeline strip's parts are 2px apart; parts wide enough carry their value inside, and every part has a tooltip. The funnel's bars are in the stage colours (Won in Midnight), joined by bands in the earlier stage's tint, with the share that carried on written on each band and the value and deal count under each bar. The closed-deals chart uses Sea Green for won and `--lost` for lost, with a legend that says which side is which.

**Tables:** header row (title, Add button), a toolbar (search and, on Contacts, the status filter as a segmented control), then the table panel. A count under the table: "40 contacts".

**Record pages:** a two-column layout. The left column (about 360px) holds a details panel with the fields as label and value pairs, and Edit and Delete at the top; below it the linked records. The right column holds the timeline panel: a "Log activity" button that opens a short inline form (type as three toggle buttons, description, date defaulting to now, optional follow-up date), then the entries on a vertical line, each with a round icon (note, phone, mail, or an arrow in the stage colour for stage changes). Overdue follow-ups on the timeline show their date in `--raspberry-text`.

**Pipeline:**

```
┌──┬─────────────────────────────────────────────────────────────────────┐
│▣ │ Pipeline     [Open pipeline] [Expected revenue] [Late, 3] [Add deal]│
│  ├──────────┬──────────┬──────────┬───────────┬─────────┬──────────────┤
│▤ │(New) 6 + │(Qual) 5 +│(Prop) 4 +│(Negot) 3 +│(Won) 24+│(Lost) 18 +   │
│  │$74K      │$140K     │$165K     │$253K      │$664K    │$412K         │
│▤ │$7.4K exp.│$35K exp. │$82.5K    │$189.8K    │Won, all │Lost, all     │
│  │▬──────── │▬▬─────── │▬▬▬────── │▬▬▬▬▬───── │time     │time          │
│▤ │┌────────┐│          │          │           │┌───────┐│┌───────┐     │
│  ││Name    ││  cards   │          │           ││row $K ││││row $K │     │
│▤ ││Org     ││          │          │           ││row $K ││││row $K │     │
│  ││$18,000 ││          │          │           ││Show   ││││Show   │     │
│  ││10% ▬── ││          │          │           ││all 24 ││││all 18 │     │
│  │└────────┘│          │          │           │└───────┘│└───────┘     │
└──┴──────────┴──────────┴──────────┴───────────┴─────────┴──────────────┘
```

Columns sit on `--strip` with 12px gaps, fill the height of the window, and each scrolls on its own. The summary figures are small white panels; the late one has an alert icon and Raspberry text. Cards are white with 8px corners: the name and organization, the Late badge at the top right when late, then the value in JetBrains Mono beside the close date, then the probability, its bar and the expected revenue. Won and Lost rows sit in one white panel per column, divided by `--line`, with long organization names cut short with an ellipsis; long deal names wrap. A dragged card lifts with a stronger shadow, without tilting, and a gap opens where it will land.

### 4.7 Words

Plain business English, short labels, no exclamation marks. Buttons say what they do: "Add contact", "Save deal", "Log activity", "Mark done", "Delete deal". Dates read as "12 Mar 2026" in tables. On the dashboard, follow-up dates read "Today", "Tomorrow" or "In 3 days", and overdue ones "24 Nov, 6 days late". On a timeline they read "Follow up in 3 days", or "Follow-up due 3 days ago" when overdue. Both have the full date in a tooltip. When an activity happened reads "Today, 9:12", "Yesterday, 16:05" or "Fri 27 Nov". Money always carries its `$`.
