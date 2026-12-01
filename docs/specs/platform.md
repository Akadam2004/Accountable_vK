# Spec: Platform

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds how Accountable runs, how it's checked and how it's built, across every area.

Related: `sample-data.md` (what a new database is filled with), `colour-mode.md` (the colour mode's technical design, 3.5), and each area file for its own endpoints in 3.3.

## Decisions

- **C8. The one command checks what it needs.** `npm run dev` needs Node and uv, which someone non-technical may not have. `docs/STATUS.md` lists the two installs with links, for Mac, Linux and Windows, and `npm run dev` checks for both and says plainly what's missing.

## 2.5 Non-functional requirements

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
  - Then it runs `npm run check:quick` on Ubuntu: every check in N9 but the end-to-end tests. Those run only in `npm run check` on a developer's computer, which is run before every merge.
- **N12 Subagents:** Claude Code has two project subagents, each running on Sonnet, that report what they find and change nothing:
  - `reviewer` reviews a branch, a commit or a range with `docs/REVIEW.md` and reports its findings by severity. It has the read tools and a shell, and a hook of its own lets the shell run only commands that read, such as `git diff`, `git log`, `git show` and `grep`. Anything else is blocked, including `$( )`, backticks and redirects into a file.
  - `ui-check` opens each page of the running app with the Playwright MCP server, in light and dark mode, and reports anything broken, off-brand (against the `brand` skill) or different from this spec. Its screenshots go in `.playwright-mcp/`, which git ignores. It has the read tools and the browser tools it needs to look, with no tools that edit files and none for dragging, uploading or running arbitrary code. It doesn't save forms or change data.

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

Each area's endpoints are in its area file: A1 in `organizations.md`, A2 in `contacts.md`, A3 in `deals.md`, A4 in `pipeline.md`, A5 in `activities.md`, A6 in `records.md` and A7 in `dashboard.md`. These are the ones for the whole app:

| ID | Method and path | Purpose |
|---|---|---|
| A8 | `GET /health` | `{"ok": true}` when the API is running |
| A9 | `POST /_test/reset` | Restores the sample data for the end-to-end tests. It exists only when the tests start the API with `ACCOUNTABLE_TEST_RESET=1`, and returns 404 otherwise |

**A10** Errors return `{"detail": "..."}` in plain English: 404 for a missing record, 422 for a bad field (with an `errors` list giving each field's message), and 409 for an edit or delete of a stage change.

### 3.4 Code layout

The code is grouped by business area, not by technical layer, so each area can grow, and new ones can be added, without touching the others.

- **Backend** (`backend/`): the shared plumbing (the app, settings, database, clock, errors and sample data) at the top, and the CRM in `backend/crm/`: one module per record (`organizations`, `contacts`, `deals`, `activities`), plus `stages` (the stage rules in 2.2, with no database), `dashboard` and `fields` (the field types the records share). Each record's module holds its Pydantic models, its queries and its routes, in that order. Queries are plain functions that take a connection, so the seed or a later area can call them without going through HTTP. A later area, such as the ERP, gets its own package beside `crm/`.
- **Frontend** (`frontend/src/`): `app/` is the shell and routes, `ui/` the brand components used across screens, `lib/` the shared code that isn't visual, `styles/` the colour tokens for both modes (3.5), the fonts and the base styles, and `features/<area>/` everything for one area: its pages, forms, components, API hooks and logic. A feature can use another feature's exports (the pipeline opens the deal form). Code moves into `ui/` or `lib/` once a second feature needs it.
- **API paths stay flat** (`/api/deals`, and later `/api/invoices`). They don't mirror the folders.
- **Server data:** after any change, every query refreshes, except the record that was just deleted.
- **The one command** is `scripts/dev.mjs`, written with Node's built-ins only, because it runs before `npm install`. `scripts/check.mjs` runs the checks in N9. `lefthook.yml` and `.claude/hooks/` hold the hooks in N10, `.github/workflows/ci.yml` is the CI in N11, and `.claude/agents/` holds the subagents in N12, with the reviewer's hook in `.claude/hooks/`. The commands are npm scripts in the root `package.json`, so they work the same on Mac, Linux and Windows.
