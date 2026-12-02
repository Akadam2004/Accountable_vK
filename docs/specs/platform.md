# Spec: Platform

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds how Accountable runs, how it's checked and how it's built, across every area.

Related: `deploy.md` (the built app on Supabase and Render, `npm start` and the settings), `users.md` (signing in, the stand-in user and the `users` table), `sample-data.md` (what a new database is filled with), `colour-mode.md` (the colour mode's technical design, 3.5), and each area file for its own endpoints in 3.3.

## Decisions

- **C8. The one command checks what it needs.** `npm run dev` needs Node and uv, which someone non-technical may not have. `docs/STATUS.md` lists the two installs with links, for Mac, Linux and Windows, and `npm run dev` checks for both and says plainly what's missing.
- **C25. The database is changed by migrations.** The shared database on Supabase holds the team's real data, so it can't be rebuilt with `npm run seed` the way the local file could. So the tables are made and changed by migrations, numbered steps that run in order when the API starts, each once, on SQLite and Postgres alike, and the database records which have run. A change to the tables adds a migration and never edits one that's been merged.

## 2.5 Non-functional requirements

- **N1 Start:** `npm run dev` checks for Node 24 or later and uv (C8), installs what's missing, and checks that ports 8000 and 5173 are free, saying what's wrong and how to fix it if not. It then starts the backend on port 8000 and the frontend on port 5173, opens nothing by itself, and prints the address once both answer. Ctrl+C stops both. It always uses the SQLite file at `data/accountable.db`, with stand-in sign-in on (C18), and never touches Supabase, even with the Supabase settings in `.env`. A new database is filled with sample data on first start; an existing one, even an empty one, is left as it is, after the migrations bring it up to date (C25).
- **N2 Reset:** `npm run seed` replaces all the data in the SQLite file at `data/accountable.db` with fresh sample data, even while the app is running. It never touches Supabase.
- **N3 Offline:** `npm run dev` and the tests need no internet connection. The built app needs one, for Supabase (`deploy.md`), and loads nothing else from the internet: the fonts and every script come with the app.
- **N4 Persistence:** every change is saved to the database before the screen shows it as done, except pipeline moves, which show first and roll back on failure.
- **N5 Speed:** with the sample data under `npm run dev`, each API call answers in under 100ms and each screen is ready in under 500ms. The built app's speed depends on Render and Supabase being in nearby regions (N17), and the first visit after 15 minutes without any waits about a minute while Render wakes the service.
- **N6 Keyboard:** every action works by keyboard. Focus is always visible. Dialogs trap focus, close with Escape and return focus to where it was. Pipeline cards can be moved with the keyboard (Space to pick up, arrows to move, Space to drop, Escape to cancel), and a screen reader hears where the card is picked up, moved and dropped. Every field has a visible label, and errors are linked to their field.
- **N7 Errors:** the browser console has no errors or warnings in normal use.
- **N8 Tests:** `npm test` runs the backend tests (pytest) and the frontend unit tests (Vitest), each failing below 80% coverage, then the end-to-end tests in Google Chrome (Playwright), stopping at the first suite that fails. The tests use a database of their own and start their own API and web app on ports 8001 and 5174, so they work while `npm run dev` is running. They sign in as the stand-in user (C18), need no internet connection and never touch Supabase, with or without the Supabase settings in `.env`. The sign-in token checks are tested with signing keys the tests make themselves (3.6), and a test checks that every API route refuses a request with no sign-in, apart from the open ones U1 names. Every unit test runs in under a second on a developer's computer, since CI's machine is much slower. A stray `test.only` or `it.only` fails the run.
- **N9 Checks:** `npm run check` runs Prettier, ESLint (the recommended TypeScript, React Hooks and accessibility rules), ruff format, ruff check, tsc, ty and gitleaks, then everything `npm test` runs. It runs them all even after one fails, ends with a summary, and fails if any of them failed. No function has a cyclomatic complexity over 15. gitleaks scans every commit on every branch and the files on disk, allowing only the git-ignored `.env`, and Supabase's publishable key in the git-ignored build, `frontend/dist/`, which is safe to publish (C19). Anything else in the build, a secret key included, still fails. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting.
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
  - `ui-check` signs in to the app `npm run dev` runs as the stand-in user (C18) and opens each page with the Playwright MCP server, the sign-in screen included, in light and dark mode, and reports anything broken, off-brand (against the `brand` skill) or different from this spec. Its screenshots go in `.playwright-mcp/`, which git ignores. It has the read tools and the browser tools it needs to look, with no tools that edit files and none for dragging, uploading or running arbitrary code. It doesn't save forms or change data.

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
| Backend | FastAPI, Pydantic, SQLAlchemy Core; SQLite for `npm run dev` and the tests, and Postgres on Supabase for the built app |
| Postgres driver | psycopg 3 (`psycopg[binary]`) |
| Migrations | Alembic |
| Checking sign-in tokens | PyJWT, with its `crypto` extra for RS256, ES256 and EdDSA |
| Signing in from the browser | `@supabase/supabase-js`, for its Auth client only |
| Running both at once | `concurrently` |

The Postgres driver, Alembic, PyJWT and Supabase's client came in with sign-in and Supabase, one for each job, each the usual, maintained choice:

- psycopg 3 is the Postgres driver SQLAlchemy itself defaults to from 2.1.
- Alembic is SQLAlchemy's own migration tool, and handles SQLite's limits on changing a table.
- PyJWT is the most widely used library for checking these tokens in Python, and its key client fetches and keeps Supabase's public keys.
- Supabase's client renews the session and keeps a browser's tabs in step, which would otherwise be written by hand against an API that Supabase changes.

### 3.2 Database

Tables `users` (C17), `organizations`, `contacts`, `deals` and `activities`, with the fields in 2.1. Each record's `created_by` and `updated_by` point to `users`, from which no one is ever deleted. Organizations, contacts and deals also store their name in lower case, for search (C20). Foreign keys are `ON DELETE SET NULL` (contact and deal to organization, deal to main contact, activity to contact and to deal). Deleting a contact or deal first deletes the activities that would be left with no links, in the same transaction. Each record also has a `version` (C26). `deals.position` is an integer within its stage; a move renumbers the column it leaves and the column it joins. Every change that places a deal in a column (a move, a new deal, a stage change in the edit form, or deleting a deal, which renumbers its column) runs one at a time. On Postgres it first takes a lock for the pipeline, an advisory lock held until its transaction ends, and SQLite lets only one change be written at a time anyway. So two people moving cards at once can't leave two deals at the same place. Money is a whole number of dollars. Dates and times are stored in date columns and sent as ISO strings. Stage-change activities also store `from_stage` and `to_stage`, which give the timeline's arrow its stage colour.

`npm run dev` and `npm run seed` use a SQLite file at `data/accountable.db`, and the tests a SQLite database of their own. The built app uses Postgres on Supabase, set by the `DATABASE_URL` setting (N13). The same queries run on both.

For Postgres, the API uses psycopg 3 and names it in the address (`postgresql+psycopg://`) whatever form `DATABASE_URL` is pasted in, so it doesn't depend on SQLAlchemy's default driver, which changed in SQLAlchemy 2.1. It asks for SSL (`sslmode=require`) unless the address already says otherwise. It keeps at most 10 connections, and checks a connection before using it, so one dropped while Render's service slept is replaced.

The migrations (C25) are Alembic's, and run when the API starts, before it answers. The first one makes the tables as they were before sign-in. A database that already has those tables but no record of migrations, such as a local one made before this change, is marked as having run it, then brought up to date, keeping its records. Changes that SQLite can't make to a table in place use Alembic's batch mode, which rebuilds the table. On Postgres, the migration that makes a table also closes it to Supabase's Data API (C22, N16), and the first migration closes Alembic's own `alembic_version` table the same way.

### 3.3 API

JSON under `/api`. Lists return everything, since the data is small; tables search and sort in the browser. Every route needs a signed-in person, apart from the open ones U1 names (3.6). An edit or a delete of a record sends the `version` it started from (C26): in the body of a PATCH, and as `?version=` on a DELETE. A move (A4) and marking a follow-up done don't (2.1h).

Each area's endpoints are in its area file: A1 in `organizations.md`, A2 in `contacts.md`, A3 in `deals.md`, A4 in `pipeline.md`, A5 in `activities.md`, A6 in `records.md`, A7 in `dashboard.md`, A11 and A13 in `users.md`, and A12 in `search.md`, and A14 and A15 in `export.md`. These are the ones for the whole app:

| ID | Method and path | Purpose |
|---|---|---|
| A8 | `GET /health` | `{"ok": true}` when the API is running |
| A9 | `POST /_test/reset` | Restores the sample data for the end-to-end tests. It exists only when the tests start the API with `ACCOUNTABLE_TEST_RESET=1`, needs no sign-in (U1), and returns 404 otherwise. The API won't start with it on as the built app, since it wipes the database |

**A10** Errors return `{"detail": "..."}` in plain English: 401 when nobody is signed in, 404 for a missing record, 422 for a bad field (with an `errors` list giving each field's message), and 409 for an edit or delete of a stage change, or for an edit or delete of a record someone else has changed since it was opened, saying who (2.1h).

### 3.4 Code layout

The code is grouped by business area, not by technical layer, so each area can grow, and new ones can be added, without touching the others.

- **Backend** (`backend/`): the shared plumbing (the app, settings, database and its migrations, sign-in and users, clock, errors and sample data) at the top, and the CRM in `backend/crm/`: one module per record (`organizations`, `contacts`, `deals`, `activities`), plus `stages` (the stage rules in 2.2, with no database), `dashboard`, `search`, `export` and `fields` (the field types the records share). Each record's module holds its Pydantic models, its queries and its routes, in that order. Queries are plain functions that take a connection, so the seed or a later area can call them without going through HTTP. A later area, such as the ERP, gets its own package beside `crm/`.
- **Frontend** (`frontend/src/`): `app/` is the shell (with the top bar and the user menu), the sign-in gate and routes, `ui/` the brand components used across screens, `lib/` the shared code that isn't visual, `styles/` the colour tokens for both modes (3.5), the fonts and the base styles, and `features/<area>/` everything for one area: its pages, forms, components, API hooks and logic. A feature can use another feature's exports (the pipeline opens the deal form). Code moves into `ui/` or `lib/` once a second feature needs it.
- **API paths stay flat** (`/api/deals`, and later `/api/invoices`). They don't mirror the folders.
- **Server data:** after any change, every query refreshes, except the record that was just deleted. Queries also refresh when a page opens and when the window comes back into focus, which is when other people's changes show. Signing out clears them all (U4).
- **The one command** is `scripts/dev.mjs`, written with Node's built-ins only, because it runs before `npm install`. `scripts/check.mjs` runs the checks in N9. `lefthook.yml` and `.claude/hooks/` hold the hooks in N10, `.github/workflows/ci.yml` is the CI in N11, and `.claude/agents/` holds the subagents in N12, with the reviewer's hook in `.claude/hooks/`. `npm start` and `render.yaml` are in `deploy.md` (N14, N17). The commands are npm scripts in the root `package.json`, so they work the same on Mac, Linux and Windows.
