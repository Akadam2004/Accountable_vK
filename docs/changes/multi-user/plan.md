# Plan: sign-in, search and a user menu

This plan builds `docs/changes/multi-user/intent.md`. The spec on this branch already describes the product with the change in it: `docs/spec.md`, and the area files `users.md`, `search.md` and `deploy.md` (new), and `records.md`, `activities.md`, `deals.md`, `pipeline.md`, `dashboard.md`, `colour-mode.md`, `design.md`, `platform.md` and `sample-data.md` (changed). The build makes the code match them. Spec IDs are cited throughout.

The work runs in three phases: sign-in and the database, then search, then the user menu. Each phase ends with `npm run check` passing.

## Files that change

Every file belongs to exactly one part, so each part can be given to its own agent. Where one part uses something another part makes, the name is fixed in the table below, so parts in the same phase can be built at the same time against it.

Part S, the app shell, is the one part with work in every phase. The shell is where sign-in, the search and the user menu meet, so one agent keeps it throughout and nobody else edits it.

The lead, not a part, keeps `docs/STATUS.md`, this plan, and any spec file the build finds wrong (asking the person first).

### Names the parts share

| Name | Made by | Used by |
|---|---|---|
| `config.database_url()`, `local_database_url()`, `supabase_url()`, `supabase_publishable_key()`, `stand_in_enabled()`, `serves_frontend()`, `team_time_zone()`, `missing_settings()` | A | B, D, G |
| `migrate.upgrade(conn) -> bool`, true when the database had no tables | A | B, D |
| `sign_in.CurrentUser`, the signed-in person as a route dependency | B | C, I |
| `users.STAND_IN`: Alex Morgan's Supabase-style id, email and name | B | D |
| `GET /api/me` → `{id, name, email, initials, time_zone}` (A11) | B | E, K |
| `seed(conn, today, now, with_teammates)` | D | B |
| `web.serve_built_frontend(app)` | G | B |
| `fields.search_name(name)`, the lower-case copy (C20) | C | D, I |
| `activities.add_stage_change(conn, deal_id, from_stage, to_stage, at, by)` | C | D |
| Records as JSON gain `version`, `created_by_name` and `updated_by_name`. A PATCH sends `version` in its body, a DELETE sends `?version=`, and a move sends `{stage, after_id}` | C | F |
| `GET /api/search?q=` → `{organizations, contacts, deals}`, each `{total, results}`. Results have `id` and `name`, plus `industry` for organizations, `organization_name` for contacts, and `organization_name` and `stage` for deals | I | J |
| `SignedIn` (the gate), `useMe()`, `signOut()` | E | S, K |
| `nowISO()`: the team's time now | E | F |
| The stand-in session's local storage key, `accountable-stand-in` | E | H |
| `npm run build --workspace frontend` | E | G |
| `SiteSearch` | J | S |
| `UserMenu` | K | S |

### Phase 1: sign-in and the database

**Part A: database and migrations** (backend)

- `pyproject.toml`, `uv.lock`: add `psycopg[binary]`, `alembic` and `pyjwt[crypto]` (3.1). They're the only Python packages this change adds, and adding all three here means no other part edits these files.
- `backend/config.py`: every new setting, under the names in the table:
  - `local_database_url()` is always `data/accountable.db`.
  - `stand_in_enabled()` is `ACCOUNTABLE_STAND_IN=1`.
  - `serves_frontend()` is `ACCOUNTABLE_SERVE_FRONTEND=1`, which only `npm start` and `render.yaml` set.
  - `team_time_zone()` is `TZ`, or none.
  - `missing_settings()` names which of the N13 settings are missing.
- `backend/db.py`:
  - A new `users` table (C17), with `id`, `auth_id` (unique), `email` and `display_name`.
  - `created_by`, `updated_by` and `version` on organizations, contacts, deals and activities (2.1b, C26), and `name_lower` on organizations, contacts and deals (C20).
  - Postgres engines name psycopg 3 whatever form the address is pasted in, ask for `sslmode=require` unless the address says otherwise, keep at most 10 connections and check each before use (3.2).
  - `create_schema` and `is_new` go, since the migrations replace them.
- `backend/migrate.py` (new): `upgrade(conn)` runs Alembic to the latest migration on the connection it's given. First it marks a database made before migrations as already at `0001` (3.2).
- `backend/migrations/env.py`, `backend/migrations/script.py.mako` (new): Alembic is configured in code, with no `alembic.ini`. It uses batch mode on SQLite.
- `backend/migrations/versions/0001_before_sign_in.py` (new): the four tables exactly as `main` has them. On Postgres it revokes every privilege from `anon` and `authenticated` on each table and on `alembic_version`, and turns on row-level security with no policies (C22, N16).
- `backend/migrations/versions/0002_sign_in_and_sharing.py` (new): the `users` table, closed the same way on Postgres, and the new columns. It fills `name_lower` with Python's `str.lower`, so accented letters match (C20), and sets `version` to 1.
- Tests: `backend/tests/test_migrations.py`, `test_db.py` and `test_config.py` (all new).

**Part B: sign-in and users** (backend)

- `backend/sign_in.py` (new):
  - Checks tokens as 3.6 sets out. It uses PyJWT's `PyJWKClient` on `SUPABASE_URL/auth/v1/.well-known/jwks.json` and accepts only RS256, ES256 and EdDSA. `iss`, `aud`, `role`, `sub` and expiry are all required, and an anonymous sign-in is refused. A token naming a key it doesn't have makes it fetch the keys again.
  - `check_signing_keys()` runs when the built app starts. It stops if Supabase publishes no keys, saying to turn on JWT signing keys, and carries on if Supabase can't be reached.
  - The stand-in token is made at random when the API starts and kept in memory. It's accepted only while stand-in sign-in is on (C18).
  - `CurrentUser` is the route dependency. Without a valid sign-in it gives 401 "Sign in to continue." (U1, A10).
- `backend/users.py` (new):
  - `remember(conn, claims)` adds or updates the person's row, writing only when their email or name has changed. It uses insert-or-update, so two first requests at once leave one row (C17, U6).
  - `display_name_from(metadata)` reads `display_name`, then `full_name`, then `name` (U5).
  - `person_name()` and `initials()` follow U5.
  - The `GET /me` route (A11), and `POST /_stand-in/sign-in` (A13), which also adds Alex Morgan's row if it's missing.
  - `STAND_IN`.
- `backend/main.py`:
  - An open router holds `/health`, `/_test/reset` and `/_stand-in/sign-in`. A signed-in router, `APIRouter(prefix="/api", dependencies=[Depends(current_user)])`, holds everything else (U1, 3.6).
  - At start, in this order:
    - The built app stops if a setting is missing, naming it (N13).
    - The API refuses to start with stand-in sign-in on unless its database is SQLite and it isn't serving the frontend (C18).
    - In one transaction, `migrate.upgrade` runs, then the sample data goes into a database that had no tables, with the teammates unless it's the built app (N1, N15, C24).
    - The built app checks Supabase's signing keys and serves the frontend.
  - The test reset deletes the rows and seeds again, keeping the tables.
- `backend/tests/conftest.py`:
  - One migrated SQLite file, and one seeded file, are made per run and copied for each test.
  - `client` signs in as the stand-in, `client_as(name, email)` signs test tokens for another person, and `anonymous_client` doesn't sign in.
  - The test signing keys are made once per run. Key fetches are stubbed, and the Supabase settings are taken out of the environment.
- Tests: `backend/tests/test_sign_in.py`, `test_users.py` and `test_open_routes.py` (new). `test_health.py`, `test_persistence.py` and `test_speed.py` (changed).

**Part C: records shared by a team** (backend CRM)

- `backend/crm/history.py` (new): what the four records share.
  - Joins that give `created_by_name` and `updated_by_name`: the display name, or else the email (U5).
  - The stamps for a new record and for a change: who, when, and `version + 1`.
  - `check_version()`, which gives 404, or 409 with "Jordan Blake changed this deal after you opened it. Reload to see their changes, then make yours again." (2.1h, 4.7, A10).
- `backend/crm/fields.py`: `search_name(name)`.
- `backend/crm/organizations.py`, `contacts.py`, `deals.py` and `activities.py`:
  - The routes take `CurrentUser`. Every create records who added the record, and every change records who changed it and raises the version. That includes a pipeline move and Mark done (U7).
  - A PATCH needs `version`, except an activity PATCH that sends only `done`. A DELETE needs `?version=` (2.1h).
  - Saving a name saves its lower-case copy (C20).
  - Links cleared by a delete, and other deals' places shifting, change nobody's `updated_by` or version (U7).
- `backend/crm/deals.py`:
  - `MoveIn` becomes `{stage, after_id}` (A4, 2.2.5).
  - Before any change that places a deal in a column, it takes a Postgres advisory lock held until the transaction ends: creating a deal, a move, a stage change in the edit form, and a delete (see Risks). SQLite gets no lock statement (3.2, P6).
  - A stage change's entry is added by the person who changed the stage (2.2.4).
- `backend/crm/stages.py`: `place(column_ids, deal_id, after_id)` replaces the form that takes an index.
- `backend/crm/activities.py`: `add_stage_change` takes who made the change (`by`).
- `backend/crm/dashboard.py`: follow-ups and recent activity carry `created_by_name` (D6, D7).
- `backend/errors.py`: labels for `version` and `after_id`.
- Tests:
  - `backend/tests/test_history.py` and `test_pipeline_lock.py` (new).
  - `test_organizations_api.py`, `test_contacts_api.py`, `test_deals_api.py`, `test_activities_api.py`, `test_pipeline_api.py`, `test_dashboard.py` and `test_stages.py` (changed).

**Part D: sample data with teammates** (backend)

- `backend/seed_data.py`: the four made-up teammates. Alex Morgan is `users.STAND_IN`, and Jordan Blake, Maya Collins and Theo Ward are the others. It says who added and last changed each sample record, so that each teammate added and changed some of every kind, and who made each stage change (C24, 2.6).
- `backend/seed.py`:
  - `seed(conn, today, now, with_teammates)` deletes every row, users included.
  - It adds the teammates only when asked, and otherwise leaves who added and changed each record empty.
  - It sets `name_lower` and `version`.
  - `npm run seed` always uses `local_database_url()`, never `DATABASE_URL`, and migrates that file first (N2).
- Tests: `backend/tests/test_seed.py`.

**Part E: signing in** (browser)

- `frontend/package.json`, `package-lock.json`: add `@supabase/supabase-js` (3.1) and a `build` script.
- `frontend/vite.config.ts`: a build takes `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the environment into the bundle, and nothing else from it. A build with either missing fails, naming it (N13).
- `frontend/src/vite-env.d.ts`: the types for those two settings.
- `frontend/src/lib/session.ts` (new): the one interface the app uses.
  - It has a session status (signed out, ended, or signed in), `accessToken()`, `signIn()`, `signInAsStandIn()`, `signOut()` and `endSession()`.
  - It picks the stand-in only behind `import.meta.env.DEV`, so a build leaves the stand-in code out (C18).
- `frontend/src/lib/supabaseSession.ts` (new): Supabase's Auth client, with the publishable key only.
  - The session is kept in local storage and renewed in the background (C19, U3).
  - Signing out passes `signOut({ scope: "local" })`, and the browser forgets the session even when that call fails (U4).
  - Errors become U2's words.
- `frontend/src/lib/standInSession.ts` (new): calls A13 and keeps the token under `accountable-stand-in`. Other tabs follow a sign-out through the `storage` event (U8, U4).
- `frontend/src/lib/api.ts`: sends `Authorization: Bearer <token>`. A 401 ends the session (U3).
- `frontend/src/lib/dates.ts`: `setTeamTimeZone()`. `todayISO()` and the new `nowISO()` read the team's clock, or the browser's when there's no zone (C23).
- `frontend/src/app/SignInPage.tsx`, `frontend/src/app/signIn.css` (new): the sign-in screen (U2, U8, 4.6 Sign-in).
- `frontend/src/app/SignedIn.tsx` (new): the gate.
  - It shows the sign-in screen at the same address until someone signs in (U1), with "Your session has ended. Sign in again." after a session ends (U3).
  - It loads `/me` and sets the team's time zone.
  - It clears the query cache whenever the session ends (U4, 3.4).
- `frontend/src/app/me.ts` (new): `useMe()`.
- `frontend/src/styles/tokens.test.ts`: contrast tests for every new colour pair, all known from the spec now. They're for the sign-in screen (`--ink-muted` on `--page`), the search results (`--ink`, `--ink-muted` and `--sea-green-text` on `--raised` and on `--hover`) and the user menu (`--ink` on `--strip`, `--ink-muted` on `--raised`) (4.2, 4.5).
- Tests: `frontend/src/lib/session.test.ts`, `supabaseSession.test.ts`, `standInSession.test.ts` and `api.test.ts` (new), `dates.test.ts` (changed), and `frontend/src/app/SignInPage.test.tsx` and `SignedIn.test.tsx` (new).

**Part F: records on screen** (browser)

- `frontend/src/ui/RecordHistory.tsx`, `frontend/src/ui/recordHistory.css` (new): "Added by Alex Morgan, 12 Mar 2026", then "Last changed by Jordan Blake, 28 Nov 2026" once the record has changed, or "Added 12 Mar 2026" when no one is known (R5, 4.7).
- `frontend/src/ui/SaveConflict.tsx` (new): a refused save's message in the form's error box, with "Reload" (2.1h).
- `frontend/src/lib/formErrors.ts`: a 409 on a save becomes that message, and a 404 becomes "This deal has been deleted." (4.7).
- `frontend/src/ui/DeleteRecordDialog.tsx`: sends `?version=` and shows the same message with Reload.
- Organizations: `api.ts`, `OrganizationForm.tsx`, `OrganizationPage.tsx`, `OrganizationsPage.tsx` and their tests.
- Contacts: `api.ts`, `ContactForm.tsx`, `ContactPage.tsx`, `ContactsPage.tsx` and their tests, with `ContactForm.test.tsx` new.
- Deals: `api.ts`, `DealForm.tsx`, `DealPage.tsx`, `DealsPage.tsx` and their tests.
- Activities: `api.ts`, `ActivityForm.tsx` (the version, and a date that defaults to `nowISO()`), `Timeline.tsx`, `TimelineEntry.tsx` (who added each entry, R4), `activities.css` and their tests.
- Dashboard: `api.ts`, `FollowUps.tsx`, `RecentActivity.tsx`, `dashboard.css`, `FollowUps.test.tsx` and `DashboardPage.test.tsx` (D6, D7).
- Pipeline: `api.ts`, `pipeline.ts`, `api.test.tsx` and `pipeline.test.ts`. `after_id` comes from the column as it looks after the move (A4).
- `frontend/src/test/records.ts`: the sample records gain `version` and who added and changed them.
- `e2e/sharing.spec.ts` (new).

**Part G: the built app and the commands**

- `backend/web.py` (new): `serve_built_frontend(app)`.
  - It serves the files in `frontend/dist`, and the app's page at any other address not under `/api` (C21). An unknown address under `/api` stays a JSON 404.
  - Every response gets the headers in 3.7, with `SUPABASE_URL` in `connect-src`.
- `backend/tests/test_web.py` (new).
- `scripts/start.mjs` (new): `npm start` (N14), written with Node's built-ins only.
  - It checks that port 8000 is free.
  - It reads `.env` with Node's own `process.loadEnvFile`, and names any setting that's missing.
  - It builds the frontend, then starts the API at `http://localhost:8000` with `ACCOUNTABLE_SERVE_FRONTEND=1`.
- `package.json` (root): `"start": "node scripts/start.mjs"`.
- `scripts/dev.mjs`: starts the API with `ACCOUNTABLE_STAND_IN=1` and `DATABASE_URL` set to the local file, and takes the Supabase settings out of its environment (N1).
- `render.yaml` (new): the web service in N17, with the three settings listed as `sync: false` and no values, plus `TZ`, `ACCOUNTABLE_SERVE_FRONTEND=1`, the health check and `autoDeployTrigger: checksPass`.

**Part H: end-to-end setup and sign-in tests**

- `playwright.config.ts`: the API starts with `ACCOUNTABLE_STAND_IN=1`, and both servers start without the Supabase settings (N8).
- `e2e/fixtures.ts`: each test starts signed in as the stand-in, through a storage state holding a token from A13. A test can ask to start signed out.
- `e2e/helpers.ts`: `api(page)` sends the stand-in's token.
- `e2e/sign-in.spec.ts` and `e2e/build.spec.ts` (new).
- `.claude/agents/ui-check.md`: it signs in with "Sign in as Alex Morgan" and checks the sign-in screen too (N12).

**Part S: the app shell** (browser; this phase's slice)

- `frontend/src/app/App.tsx`: the routes go inside `SignedIn`.
- `frontend/src/app/App.test.tsx`: it signs in first, and checks that a signed-out app shows the sign-in screen at any address.
- `frontend/src/app/Sidebar.tsx`: today's date is the team's (C23).

### Phase 2: search

**Part I: search API** (backend)

- `backend/crm/search.py` (new): `GET /search?q=` (A12).
  - It trims `q` (S6), lower-cases it with `search_name`, and matches it with `contains(..., autoescape=True)`, so `%` and `_` match only themselves (S6, C20).
  - It returns up to 5 records of each kind, names that start with `q` first and then alphabetical, with how many match in all (S2), and what tells each apart (S3).
- `backend/crm/__init__.py`: adds the search router.
- `backend/tests/test_search.py` (new).

**Part J: search box** (browser)

- `frontend/src/features/search/api.ts`, `SiteSearch.tsx`, `results.ts` and `search.css` (new).
  - It follows the WAI-ARIA combobox pattern: an input with `role="combobox"`, a `listbox` panel on `--raised`, and `aria-activedescendant` for the highlighted row. A polite live region gives the count (S1 to S5, 4.6 Search results).
  - Results come from a TanStack query keyed by what's typed, so a slow older reply can't replace a newer one.
- Tests: `frontend/src/features/search/SiteSearch.test.tsx` and `results.test.ts` (new), and `e2e/search.spec.ts` (new).

**Part S: the app shell** (this phase's slice)

- `frontend/src/app/TopBar.tsx` (new), `frontend/src/app/AppShell.tsx` and `frontend/src/app/app.css`: the 64px top bar over the content area (4.4), with `SiteSearch` (400px) on the left. On the pipeline it spans the full width. It takes the place of the content area's top padding.
- `frontend/src/app/App.test.tsx`: every page has the top bar, with the search in it.
- `e2e/top-bar.spec.ts` (new) and `e2e/keyboard.spec.ts`: Tab now reaches the search before the page.

### Phase 3: the user menu

**Part K: user menu and theme** (browser)

- `frontend/src/app/UserMenu.tsx`, `frontend/src/app/userMenu.css` (new): the round button with the person's initials, named "AM, menu for Alex Morgan", with the tooltip "Menu for Alex Morgan" (U9).
  - It's built on Radix's DropdownMenu, already in `radix-ui`, which gives the arrow keys, Enter, Space and Escape with focus returned to the button.
  - Inside: the person's name and email, "Theme" as a radio group of Light, Dark and System with a tick by the current one (M1), then "Sign out" (U4). The look is in 4.5.
- `frontend/src/lib/colourMode.ts`: `light`, `dark` or `system`. No choice, or any other value, means System. On System it follows `prefers-color-scheme` and changes with it while the page is open (M5, 3.5).
- `frontend/public/theme.js` (new), `frontend/index.html`: the inline script becomes a file loaded at the top of the head (3.5, 3.7).
- `frontend/src/ui/ModeToggle.tsx` and `frontend/src/ui/ModeToggle.test.tsx`: deleted.
- `frontend/src/ui/PageHeader.tsx`, `frontend/src/ui/RecordHeader.tsx`, `frontend/src/app/NotFoundPage.tsx`, `frontend/src/features/dashboard/DashboardPage.tsx` and `frontend/src/features/pipeline/PipelinePage.tsx`: the toggle leaves the header row (4.4).
- `frontend/src/ui/ui.css`: the toggle's styles go.
- `frontend/src/test/setup.ts`: a `matchMedia` stand-in that a test can set to dark, reset after each test.
- `eslint.config.js`: browser globals for `frontend/public/*.js` (see Risks).
- Tests: `frontend/src/app/UserMenu.test.tsx` (new) and `frontend/src/lib/colourMode.test.ts`. `e2e/user-menu.spec.ts` (new), `e2e/colour-mode.spec.ts` (rewritten for the menu) and `e2e/pipeline.spec.ts`, where the 1280px check looks for the menu's button in place of the toggle.

**Part S: the app shell** (this phase's slice)

- `frontend/src/app/TopBar.tsx`: `UserMenu` at the right end.
- `frontend/src/app/App.test.tsx`: the check that the toggle sits in each header becomes a check that the user menu sits at the right end of the top bar on every page.
- `e2e/top-bar.spec.ts`: the menu's button sits at the right end of the top bar on every page.

### Found during the build: phase 1

Changes to this plan that the build turned up.

- **Open points settled** with the person before the build: all four as suggested. `docs/specs/platform.md` 3.2 now names deleting a deal among the changes that take the pipeline lock.
- **Part B:** `GET /me` (A11) and `POST /_stand-in/sign-in` (A13) are routes in `backend/sign_in.py`, not `backend/users.py`. `users.py` holds the people and their names, and `sign_in.py` the routes that need `CurrentUser`. The other way round was a circular import. `backend/tests/helpers.py` (new) holds what the backend tests share beyond fixtures: starting the API signed in, the test signing keys, and edits and deletes sent with the record's version.
- **Part E:** `frontend/src/app/StandInSignIn.tsx` (new) holds the stand-in panel. `SignInPage.tsx` uses it only behind `import.meta.env.DEV`, so a build leaves it out (C18). `vite.config.ts` also undoes a test's stubbed settings after it (`unstubEnvs`), as it already did for globals.
- **Part F:**
  - `frontend/src/ui/ConfirmDialog.tsx` renders its description as a `div`, so a refused delete's message and Reload can sit in it without React's warning about a `div` in a `p`.
  - The record pages (`OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx`) keep showing the record while its edit form is open. Otherwise the refresh after a save refused with a 404 swapped the page for "That deal doesn't exist." and took the form, and its message, with it (2.1h).
  - `frontend/src/test/savingAnEdit.ts` (new) holds the save-conflict cases that each form's tests run.
  - `activities.css`, `dashboard.css` and `backend/crm/dashboard.py` didn't need to change: who added an entry sits in lines already styled in `--ink-muted`, and the dashboard's activities carry the names from `list_activities`.
- **Part H:** `e2e/dashboard.spec.ts` and `e2e/pipeline.spec.ts` now reach the API through `api(page)`, which signs in. `e2e/deals.spec.ts` matches today's date exactly, now that "Last changed by…" shows it too. `e2e/colour-mode.spec.ts`'s blocked-storage test signs in first, since the browser can't keep the session either.
- **Part G:** `render.yaml` sets `TZ` to `Asia/Kolkata` and the region to `singapore`, both confirmed by the person after phase 2.
- **Settled with the person after phase 2:** after `npm start`, `npm run check` failed its gitleaks scan of the files on disk, because the git-ignored `frontend/dist/` holds the publishable key, which the build puts there on purpose (C19). The person asked to keep `frontend/dist/` scanned, so `.gitleaks-worktree.toml` allows only gitleaks' `generic-api-key` rule matching a value that is wholly `sb_publishable_…`, and only under `frontend/dist/`. Checked by hand: a real build passes, while a secret key (`sb_secret_…`) planted in the build, and a publishable key in the source, both fail. The allowance targets the rule because gitleaks 8.30 applies `condition = "AND"` only to an allowlist that targets rules: on a global one, the path alone let a secret key through. `AGENTS.md` and `platform.md` N9 say so.

### Found during the build: phase 2

- **Part I:** a search that's empty, or only spaces, answers three empty groups without asking the database. `backend/tests/test_speed.py` times `GET /api/search?q=a` with the other reads (N5).
- **Part J:**
  - While the reply for a newer text is on its way, the last results stay on screen (`keepPreviousData`), so the panel doesn't flicker as each letter is typed. They aren't announced, and the no-matches line waits for its own reply.
  - Each result row takes the focus when pressed with the mouse (`tabIndex={-1}`), and the results close when the focus leaves the search and its results. Holding the focus in the box with `preventDefault` on the panel's mouse down would have needed a handler on the listbox, which jsx-a11y's rules then want focusable. Enter opens a row that has the focus.
  - The no-matches line shows in the panel and is also what the live region announces, so the end-to-end tests find it as a paragraph.
- **Part S:** the top bar is a `div`, not a `header`: each page's header row is its `header`, which the tests use to find the header row. `e2e/search.spec.ts` closes the results with a click on the sidebar, since the panel lies over the header row. ui-check found "Page not found" starting 48px lower than every other page, from its own top padding, so that padding is gone and `e2e/top-bar.spec.ts` checks every page starts straight under the bar.

### Found during the build: phase 3

- **Part K:**
  - The menu button is named "AM, menu for Alex Morgan", with the tooltip "Menu for Alex Morgan". Axe failed the name U9 gave it under WCAG 2.5.3 (label in name): the visible "AM" has to be part of the name, so that "click AM" works by voice. Agreed with the person, and U9 updated.
  - The menu opens with `modal={false}`. Radix's modal menu hides the rest of the page from screen readers while its controls can still take the focus, which axe reports (`aria-hidden-focus`). The WAI-ARIA menu button pattern leaves the page as it is.
  - `colourMode.ts` exports `currentChoice()`, `choose(choice)`, `subscribe(listener)` and `followDevice()`. `frontend/src/main.tsx` calls `followDevice()` once at start.
  - `frontend/src/test/device.ts` (new) is the `matchMedia` stand-in that `setup.ts` installs and resets. `colourMode.test.ts` also runs `public/theme.js` itself, so the script and the app can't drift apart.
  - The tick by the current theme is in `--sea-green-text`, which `tokens.test.ts` already checks on `--raised` and `--hover`.
  - From ui-check:
    - Radix focuses a menu row as the mouse points at it, so a pointed-at row drew the keyboard's focus ring as well as its `--hover` fill.
    - A theme picked with the mouse sent the focus back to the button, which then showed its ring and opened its tooltip.
    - The menu now notes when the mouse is in use. A row then shows only its fill, and the focus isn't sent back to the button. With the keyboard, both work as before, and Escape still returns the focus to the button.
    - The theme choices are now a group named "Theme" for screen readers.
- **Tests:** `e2e/helpers.ts` gains `menuButton` and `pickTheme`. `e2e/keyboard.spec.ts` now expects Tab to reach the search, then the menu's button, then the page. `e2e/build.spec.ts` checks the built page has no inline script and loads `theme.js` before its title. `.claude/agents/ui-check.md` picks the theme from the menu.

### Found during the build: after ui-check

Fixes made once the three phases were built, after `npm run check` and the `multi-user` ui-check. Each changed files the plan hadn't listed, or listed for another reason.

- **Open pipeline Value bar (D3):** `frontend/src/features/dashboard/PipelineStrip.tsx` now shows every part's amount in a `.strip__label` span, and `dashboard.css` hides it when it wouldn't fit whole (a container query on the part's own width), so it's never cut off. A part no longer needs 10% of the value to show it. `e2e/dashboard.spec.ts` checks it at 1280px.
- **"Log activity" (D6, 4.5):** `FollowUps.tsx` uses the default 36px secondary button, and `dashboard.css` loses the ghost button's overrides.
- **Record panel titles (4.3):** one rule in `frontend/src/ui/ui.css` made them 16px, and it's gone, so they're 18px / 600. `e2e/page-layout.spec.ts` (new) checks all three kinds of record page.
- **"Page not found" (4.4):** `NotFoundPage.tsx` uses `PageHeader` with "Go to the dashboard" as the primary action at the right. `e2e/start.spec.ts` checks where it sits and its height.
- **After the review:**
  - `backend/main.py`, `backend/web.py` and their tests: the built app answers 404 to any method at an unknown `/api` address (A13), doesn't publish `/docs`, `/redoc` or `/openapi.json` (U1), and the API won't start with `ACCOUNTABLE_TEST_RESET=1` as the built app (A9).
  - `backend/tests/test_sign_in.py` pins that unknown keys make at most one fetch in 30 seconds, which PyJWT already does.
  - `docs/specs/users.md` and `platform.md` say so.

### Files that stay as they are

These shouldn't need to change. If one does, update this plan first.

- `frontend/src/app/queryClient.ts`: TanStack Query already refreshes when a page opens and when the window comes back into focus (3.4).
- `frontend/src/lib/tableState.ts`: "Show all in Contacts" uses its existing `q`.
- `frontend/src/features/pipeline/Board.tsx`: `after_id` is worked out in the pipeline's `api.ts`.
- `frontend/src/styles/tokens.css`: no token changes value.
- `scripts/check.mjs`, `lefthook.yml` and `.github/workflows/ci.yml`: CI still needs no secrets.
- `e2e/accessibility.spec.ts`, `e2e/start.spec.ts` and `e2e/speed.spec.ts`.
- `README.md`.

## Order of work

Before any part starts, the lead and the person settle the open points at the end of Risks.

**Rules during the build:**

- A part edits only its own files. A change needed in another part's file goes to that part, or to the lead.
- A file not listed here that has to change gets added to this plan first.
- A departure from the spec or the intent is asked about, not decided.
- No phase ends with `npm run check` failing, even when the failing test itself looks wrong.

### Phase 1: sign-in and the database

1. **A and B together.** B's `main.py` and `conftest.py` call A's `migrate.upgrade`.
   - Done when the backend tests pass, every API route needs a sign-in, and the existing CRM tests pass signed in as the stand-in.
   - `npm run check:quick` passes. The browser can't sign in yet, so the end-to-end tests wait for step 2.
2. **C, D, E, F, G, H and S's slice, at once.** Each part codes against the names in the table.
   - F's unit tests stub the API, so F doesn't wait for C. F's `sharing.spec.ts` passes once C is in.
   - D waits only for C's `search_name` and `add_stage_change`, which are small, so C does them first.
3. **End of the phase:**
   - `npm run check` passes.
   - ui-check runs on the sign-in screen and the record pages, in light and dark.
   - Optionally, `npm start` runs once against Supabase (see Risks).
   - The lead updates `docs/STATUS.md` (how to run, the settings in `.env`, `npm start`, and the "no migrations yet" line goes), and the work is committed as "Build: sign-in and the database".

After phase 1, success criteria 2 and 3 hold. The theme toggle is still in each header row, and there's no way to sign out on screen yet.

### Phase 2: search

1. **I, J and S's slice, at once.** J codes against A12's shape, and S places `SiteSearch` in the new top bar.
2. **End of the phase:**
   - `npm run check` passes.
   - ui-check runs on every page with the top bar, and with the search results open, in light and dark.
   - `docs/STATUS.md` is updated, and the work is committed as "Build: search".

After phase 2, success criterion 4 holds. The right end of the top bar stays empty until phase 3.

### Phase 3: the user menu

1. **K and S's slice, at once.**
2. **End of the phase:**
   - `npm run check` passes.
   - ui-check runs on every page, the sign-in screen, the open menu and the search results, on Light, Dark and System.
   - The by-hand checks in Proof run, with `npm start` against Supabase.
   - `docs/STATUS.md` is updated, and the work is committed as "Build: the user menu".

Then Deploy: the `reviewer` subagent reviews the branch, the fixes are made, `docs/IMPROVE.md` is followed, `npm run check` passes, the branch is merged, and Render is set up from `render.yaml`.

## Risks

1. **The stand-in sign-in reaching the built app.** It would let anyone in without a password. There are three guards, each tested:
   - The API won't start with stand-in sign-in on unless its database is SQLite and it isn't serving the frontend.
   - A13 answers 404 when stand-in sign-in is off.
   - The stand-in code sits behind `import.meta.env.DEV`, so a build leaves it out, which `e2e/build.spec.ts` checks in the bundle.

   The stand-in token is random for each API process and is accepted only while stand-in sign-in is on.
2. **A token check that lets the wrong token in.** The usual failures are:
   - an HS256 token signed with the publishable key, or `alg: none`;
   - an anonymous sign-in;
   - a token from another Supabase project.

   PyJWT is given only the three asymmetric algorithms, and every claim in 3.6 is required. `test_sign_in.py` has a test for each refusal.
3. **Postgres code the tests can't run.** The tests use SQLite only, so `npm run check` never runs the psycopg address, SSL, the connection limit, the privileges and row-level security, the advisory lock, or the migrations on Postgres.
   - Each is tested without a database: the address is built in a unit test, Alembic writes the Postgres SQL in its offline mode, and the lock statement is compiled for Postgres.
   - Each then runs for real under `npm start` against Supabase before the merge.
4. **Migrations on the real database during the build.** The first `npm start` makes Supabase's tables, and phase 1 finishes the tables. So `npm start` waits until the end of phase 1.
   - If a migration still has to change before the merge, drop Supabase's tables by hand (they hold only sample data). Don't edit a migration that has already run there (C25).
5. **The person's own local database.** A `data/accountable.db` made before this change is marked as being at `0001`, then migrated in place. `test_migrations.py` checks this with records in the database. If it still goes wrong, `npm run seed` rebuilds the file.
6. **A half-filled Supabase.** If the sample data failed after the tables were made, the next start would find tables and never add the sample data (N15).
   - The migrations and the sample data go in one transaction, and Postgres can roll back table changes, so a failed first start leaves no tables.
   - `test_persistence.py` checks this on SQLite.
7. **Slower unit tests.** Every test app now runs the migrations when it starts, and the token tests need signing keys.
   - The migrated and seeded database files are made once per run and copied for each test.
   - The test keys are EC P-256 and Ed25519, which are quick to make, plus one RSA key, all made once per run. Key fetches are stubbed.
   - `uv run pytest --durations=10` and Vitest's timings are checked at the end of each phase, and nothing may take a second or more.
8. **The content security policy breaking the page.** It would block the inline theme script, which only becomes `theme.js` in phase 3.
   - The built app's console is checked under the policy after phase 3. A phase-1 run of `npm start` should show that one error.
   - Radix and Recharts set inline styles, which the policy allows. Supabase's client talks only to `SUPABASE_URL`, which `connect-src` allows.
9. **Two people at once.** Each case has a guard, and each guard has a test, apart from the lock's real effect, which needs Postgres:
   - A new person's first two requests both adding their row: a unique `auth_id`, with insert-or-update.
   - Two moves at once: the advisory lock.
   - A save over someone else's change: `version`.
   - A board that's out of date: `after_id`.
10. **Time zones.** Times are stored with no zone (C23).
    - The unit tests run with `TZ` unset. `dates.test.ts` sets a zone itself.
    - The end-to-end tests work dates out from the API, as `AGENTS.md` says.
11. **End-to-end tests that pass only on a fast machine.** The top bar adds two Tab stops before every page, and the menu and the search results are overlays.
    - Tests wait for the state they need, such as the menu closed or the results gone. They take what they expect from the API and never wait a set time.
    - `keyboard.spec.ts` is updated in phase 2.
12. **Secrets.**
    - The test keys are made at run time and never written to a file.
    - The fake settings in tests are plain words (`https://example.supabase.co`, `test-publishable-key`), so gitleaks has nothing to find.
    - Only the person edits `.env`, which Claude Code's hook blocks.
    - `render.yaml` names its settings without values.
13. **Render.** Render's Python environment also has to build the frontend with Node, and `npm ci` runs lefthook's install there. This is checked at the first deploy. If Render can't run Node in that build, stop and ask rather than change the stack.
14. **New dependencies.** Only the four in 3.1 are added.
    - The search box follows the WAI-ARIA combobox pattern by hand rather than adding Downshift or cmdk, since it's one field and one list, and Radix has no combobox.
    - The menu uses Radix's DropdownMenu, which is already installed.
    - `npm start` reads `.env` with Node's own `process.loadEnvFile`, so dotenv isn't needed.
15. **One ESLint addition.** `frontend/public/theme.js` is a plain browser script, and no ESLint block covers it yet, so it needs one that gives it the browser's globals, like the existing block for `frontend/src`. This sets up a new kind of file and loosens no rule. It's flagged here because `AGENTS.md` asks first about the lint setup.

### Open points to agree before the build

These are decisions the spec leaves open. The plan suggests one answer for each.

1. **Deleting a deal takes the pipeline lock too**, since it renumbers its column. Section 3.2 in `platform.md` would add it to the changes that run one at a time.
2. **The built app is told it's the built app by `ACCOUNTABLE_SERVE_FRONTEND=1`**, which only `npm start` and `render.yaml` set. That setting turns on:
   - the settings check;
   - serving the frontend;
   - the security headers;
   - the signing-key check at start;
   - the sample data without the teammates.
3. **The dashboard's greeting ("Good morning") stays on the device's clock.** Only dates and labels such as "Today" and Late follow the team's day (C23).
4. **A first `npm start` against Supabase at the end of phase 1**, to find Supabase problems before phases 2 and 3. It needs the person to put the three settings in `.env`.

## Proof

Each phase ends with `npm run check`, which runs every test below. Each line gives the spec items the test proves.

### Unit tests: backend (pytest)

`test_config.py` (A):

- The database is `DATABASE_URL` when it's set and the local file otherwise. `local_database_url()` ignores `DATABASE_URL` (N2).
- `missing_settings()` names each of the built app's missing settings (N13).
- Stand-in sign-in and serving the frontend each turn on only with the value `1`.
- The team's time zone is `TZ`, or none (C23).

`test_db.py` (A):

- `postgres://`, `postgresql://` and `postgresql+psycopg2://` all become `postgresql+psycopg://` (3.2).
- `sslmode=require` is added, and an address that already sets `sslmode` keeps its own.
- A Postgres engine keeps at most 10 connections and checks each one before use, and making the engine doesn't connect.
- SQLite keeps foreign keys on.

`test_migrations.py` (A):

- A new database migrates to the latest migration, with every table and column, and `upgrade` says it was new (C25).
- Running `upgrade` a second time changes nothing and says the database wasn't new.
- A database made before migrations, with records in it, is marked as being at `0001` and brought up to date (3.2, 2.1b):
  - its records are kept;
  - its names are lower-cased, accented ones included ("Émile" becomes "émile");
  - every version is 1, with no one as who added or changed a record.
- The Postgres SQL from every migration, written by Alembic's offline mode with no database, revokes every privilege from `anon` and `authenticated` and turns on row-level security on every table, `users` and `alembic_version` included (C22, N16).
- Alembic's comparison of the migrated tables with `db.metadata` finds no differences.

`test_sign_in.py` (B):

- A valid ES256, EdDSA or RS256 token passes, and gives the person's id, email and name (3.6).
- These are refused with 401 "Sign in to continue." (3.6, U1, A10):
  - no token, or one that isn't Bearer;
  - HS256 signed with the publishable key;
  - `alg: none`;
  - an expired token;
  - the wrong `iss`, `aud` or `role`;
  - no `sub`;
  - `is_anonymous` set;
  - a key Supabase doesn't publish;
  - something that isn't a token.
- A token naming a new key makes one more fetch of the keys and then passes, so a rotated key works without a restart. Two requests with a known key make no fetch.
- The stand-in token works only while stand-in sign-in is on, and A13 is a 404 otherwise (C18, A13).
- The API won't start, and says why, with stand-in sign-in on together with a Postgres address, or together with serving the frontend (C18).
- The built app stops at start, naming the setting, when one is missing (N13). It stops, saying to turn on JWT signing keys, when Supabase publishes no keys, and starts anyway when Supabase can't be reached (3.6).
- With the Supabase settings in the environment, an API that isn't the built app fetches nothing (success criterion 1).

`test_users.py` (B):

- A person's name is the display name, then `full_name`, then `name`, then the email (U5).
- Initials (U5):
  - "AM" from Alex Morgan, and "A" from Alex;
  - "AM" from `alex.morgan@…`, and "A" from `alex@…`;
  - dashes and underscores split the email too;
  - always in capitals.
- A person's first sign-in adds their row, a changed name in a later token updates it, and an unchanged token writes nothing (C17, U6).
- `remember` for someone another request has just added leaves one row (C17).
- `GET /api/me` gives the id, name, email, initials and `time_zone`: none without `TZ`, and `America/New_York` with it (A11, C23).

`test_open_routes.py` (B):

- Every route the app has under `/api` answers 401 with no sign-in, apart from the health check, the test reset and the stand-in sign-in (U1, N8).
- Those three answer with no sign-in.

`test_health.py`, `test_persistence.py` and `test_speed.py` (B):

- The test reset needs no sign-in and keeps the teammates (A9).
- A new database gets the sample data at start, and an existing one, even an empty one, is left as it is (N1).
- A local copy gets the teammates, and the built app gets none (C24, N15).
- If the sample data fails, the next start finds no tables and adds it (N15).
- Every GET, `/api/me` included, answers in under 100ms with a sign-in on each call (N5).

`test_history.py` (C), for each of the four kinds of record:

- A create records the signed-in person as who added and who changed the record, with version 1 (U7, 2.1b).
- An edit records the editor and version 2, and keeps who added it.
- A PATCH or DELETE sent with an old version is refused with 409 "Jordan Blake changed this deal after you opened it. Reload to see their changes, then make yours again.", and nothing is saved (2.1h, C26, A10).
- A record someone else has deleted gives 404.
- `created_by` or `updated_by` in the request's body is ignored, since the person comes from the token (U7, C19).
- Mark done, and its undo, need no version and record who changed the activity (2.1h, U7).
- A move needs no version. It records who moved the deal and raises that deal's version only (U7).
- Deleting an organization clears its contacts' and deals' link without changing their `updated_by` or version (U7).
- A record from before sign-in lists no one as who added or changed it (2.1b, R5).

`test_pipeline_lock.py` (C):

- On Postgres, creating a deal, moving one, a stage change in an edit and deleting one each take the advisory lock first (3.2, P6).
- SQLite gets no lock statement.

Changed CRM tests (C):

- `test_pipeline_api.py` (A4, 2.2.5, P6):
  - a move lands straight after the card given, and at the top when `after_id` is null;
  - after a card that has left the column, it goes to the bottom;
  - two moves made from the same out-of-date board each land after their card.
- `test_stages.py`: `place` with `after_id`.
- `test_deals_api.py`: a stage change's entry is added by the person who changed the stage (2.2.4), and a name's lower-case copy is saved on create and rename (C20).
- `test_organizations_api.py`, `test_contacts_api.py` and `test_activities_api.py`: a PATCH or DELETE needs `version`, and lists carry who added and changed each record.
- `test_dashboard.py`: follow-ups and recent activity carry who added each one (D6, D7).

`test_seed.py` (D):

- In a local copy there are four teammates with `example.com` emails. Each one added and last changed some of every kind of record, and each stage change has one of them as its author (C24, 2.6).
- Without the teammates, there are no users and no one added or changed any record (C24, N15).
- Every name has its lower-case copy.
- `npm run seed` uses the local file even with `DATABASE_URL` set, and replaces everything, users included (N2).

`test_search.py` (I):

- It finds an organization, a contact and a deal by part of a name, in any case (S1, success criterion 4).
- "ÉMILE" finds "Émile" (C20).
- `%` and `_` match only themselves, and spaces at either end are ignored (S6).
- Names that start with what's typed come first, then the rest, each alphabetical. It returns up to 5 of each kind, with the total for each (S2, A12).
- Each result has what tells it apart (S3):
  - an organization's industry;
  - a contact's organization;
  - a deal's organization and stage.
- It searches names only.
- A renamed record is found by its new name (C20).
- No match gives three empty groups (S4).
- It answers in under 100ms on the sample data (N5).

`test_web.py` (G):

- The app's page is served at `/`, at `/deals/12` and at any other address not under `/api` (C21).
- The built files are served as themselves.
- `/api/no-such-thing` is a JSON 404.
- Every response, 404s included, carries the three headers, with `SUPABASE_URL` in `connect-src` (3.7).
- An API that isn't serving the frontend sends neither the headers nor the page.

### Unit tests: frontend (Vitest)

- `lib/supabaseSession.test.ts` (E), with Supabase's client stubbed:
  - It signs in with an email and password (U2).
  - It shows "That email and password don't match." for a wrong password, and "Couldn't reach the sign-in service. Check your internet connection and try again." when Supabase can't be reached (U2).
  - Signing out asks for the local scope, and forgets the session even when that fails (U4).
  - A failed renewal ends the session (U3).
  - A sign-out in another tab signs this tab out too (U4).
  - The client gets only the publishable key (C19).
- `lib/standInSession.test.ts` (E): signing in keeps the token, so a reload stays signed in. Signing out forgets it, and another tab follows (U8, U4).
- `lib/session.test.ts` (E): the session goes from signed out to signed in, from signed in to ended on a 401 or a failed renewal, and back to signed out on Sign out.
- `lib/api.test.ts` (E): the token goes in the `Authorization` header, with no header when nobody is signed in. A 401 ends the session (U3).
- `lib/dates.test.ts` (E): with New York as the team's zone, today and now are New York's, even on a computer set to another zone. With no zone they're the browser's (C23).
- `app/SignInPage.test.tsx` (E):
  - Both fields are required, with "Enter your email." and "Enter your password." (U2).
  - While it checks, the button reads "Signing in" and can't be pressed (U2).
  - A wrong password keeps the email (U2).
  - The line about getting an account is there, and focus starts in Email (U2, 4.6).
  - With stand-in sign-in on, the screen shows the line about this copy and "Sign in as Alex Morgan", and no fields (U8).
- `app/SignedIn.test.tsx` (E):
  - Signed out, any address shows the sign-in screen, and after signing in the page that was asked for shows (U1).
  - An ended session shows "Your session has ended. Sign in again." (U3).
  - Signing out clears the records held in memory (U4, 3.4).
  - It loads `/me` and sets the team's time zone (A11, C23).
- `styles/tokens.test.ts` (E): every new colour pair passes 4.5:1 in both modes (4.2).
- `ui/RecordHistory.test.tsx` (F): "Added by…" and "Last changed by…" read as 4.7 says, "Last changed" shows only once the record has changed, and "Added 12 Mar 2026" when no one is known (R5).
- Form tests for organizations, contacts, deals and activities (F) (2.1h, 4.7):
  - A PATCH sends `version`.
  - A 409 keeps the form open with who changed the record, and "Reload" puts their saved version in place of what was typed.
  - A 404 shows "This contact has been deleted." (or deal, or organization).
- `ui/DeleteRecordDialog.test.tsx` (F, new): the delete sends `?version=`. A 409 shows who changed the record, and Reload brings in the new version and counts. A 404 says the record has been deleted (2.1h).
- Record page tests (F): each page's details end with who added the record and who last changed it (R5).
- `Timeline.test.tsx` (F): each entry shows who added it, stage changes included (R4, 2.2.4).
- `FollowUps.test.tsx` and `DashboardPage.test.tsx` (F): each follow-up and recent activity shows who added it, and Mark done sends no version (D6, D7, 2.1h).
- `pipeline.test.ts` and `api.test.tsx` (F): `after_id` is the card above the dropped one, or null at the top. A move posts `{stage, after_id}`, and a failed move still undoes only itself (A4, P6).
- `results.test.ts` (J):
  - The groups come in the order Organizations, Contacts, Deals, leaving out a group with no matches (S2).
  - "Show all in Contacts" shows only when there are more than 5, and links to `/contacts?q=…` (S2, T6).
- `SiteSearch.test.tsx` (J):
  - It has the placeholder, and shows results from the first letter (S1, S2).
  - Each result shows what tells it apart, with a deal's stage badge (S3).
  - With no match it says: No organizations, contacts or deals match "zeta". (S4)
  - From the keyboard (S5):
    - Down and Up move through the results and the "Show all" links;
    - Enter opens the highlighted one;
    - Escape closes the results, then clears the box.
  - A click opens a result and clears the box, and a click elsewhere closes the results (S5).
  - The combobox roles are in place, and the count is announced (S5).
  - Spaces at either end are trimmed before it asks (S6).
  - An older reply that arrives late doesn't replace newer results.
- `colourMode.test.ts` (K):
  - A browser with no choice is on System. A Light or Dark choice stored before this change is kept (M5).
  - System follows the device's setting, and changes with it (M5, 3.5).
  - A choice applies at once and is remembered (M1, M3).
  - When storage is blocked, the choice still works and nothing goes to the console (M3).
  - Any other stored value means System (3.5).
- `UserMenu.test.tsx` (K):
  - The button shows "AM" and is named "AM, menu for Alex Morgan", with the tooltip "Menu for Alex Morgan" (U9).
  - The menu shows the name and email, Light, Dark and System with a tick by the current one, and Sign out (U9, M1).
  - Picking a theme applies it and closes the menu (M1).
  - The arrow keys, Enter, Space and Escape work, and Escape returns focus to the button (U9, N6).
  - Sign out signs out (U4).
- `App.test.tsx` (S):
  - Phase 1: signed out, any address shows the sign-in screen (U1), and the sidebar's date is the team's (C23).
  - Phase 2: every page has the top bar, with the search (4.4, S1).
  - Phase 3: every page has the user menu at the right end of the top bar, and no toggle in its header row (4.4, U9).

### End-to-end tests (Playwright)

Every test still fails on any console error or warning (N7).

- `sign-in.spec.ts` (H):
  - Signed out, every page shows the sign-in screen, and "Sign in as Alex Morgan" then shows the page that was asked for (U1, U8, success criterion 2).
  - Signed out, the API refuses the app's calls (U1).
  - A reload and a new tab stay signed in (U3, C19).
  - When the API refuses the token, the sign-in screen shows at the same address with "Your session has ended. Sign in again.", and signing in comes back to that page (U3).
  - The sign-in screen has no sidebar or top bar, and axe finds no problems on it in light or dark (4.4, 4.6, M2).
- `build.spec.ts` (H):
  - A frontend built with fake Supabase settings contains neither "Sign in as Alex Morgan" nor the stand-in route, but does contain the email and password form (C18).
  - A build without the settings fails, naming the missing one (N13).
- `sharing.spec.ts` (F):
  - Record pages show who added each sample record and who last changed it, with the names taken from the API (R5, success criterion 3).
  - A record added in the app shows "Added by Alex Morgan" with today's date, and after an edit "Last changed by Alex Morgan" (U7).
  - Timeline entries, follow-ups and recent activity show who added them (R4, D6, D7).
  - Moving a card adds a stage change by Alex Morgan (2.2.4).
  - With two tabs (2.1h, C26):
    - a save in one tab makes the other tab's save refused with "Alex Morgan changed this deal after you opened it…", and Reload brings in the change;
    - a delete in one tab makes the other tab's save say "This deal has been deleted.".
  - A move made on an out-of-date board lands after the card it was dropped below (P6, 2.2.5).
- `search.spec.ts` (J):
  - It finds an organization, a contact and a deal by part of a name in any case, and opening one goes to its page and clears the box (S1, S5, success criterion 4).
  - "Show all in Contacts" opens Contacts with its search set (S2, T6).
  - It works with only the keyboard (S5).
  - The no-matches line shows (S4).
  - The results follow the mode, and axe finds no problems with them open, in light or dark (M2, 4.6).
- `top-bar.spec.ts` (S):
  - Every page has the 64px top bar, with the 400px search at the left and, from phase 3, the user menu's button at the right end. On the pipeline it spans the full width (4.4).
  - Nothing sits at the right of the header rows from phase 3 (4.4).
- `keyboard.spec.ts` (S): Tab reaches the search first, then the page. Everything the test covered still works by keyboard (N6).
- `user-menu.spec.ts` (K):
  - The button shows "AM", and the menu holds the name, email, theme choices and Sign out (U9, success criterion 5).
  - It works with only the keyboard, and Escape gives focus back to the button (U9, N6).
  - Signing out shows the sign-in screen and leaves no records on screen. Another tab follows at once, and a reload stays signed out (U4).
  - axe finds no problems with the menu open, in light or dark (M2).
- `colour-mode.spec.ts` (K, rewritten):
  - With no choice made, the page follows the device's setting and changes with it while open (M5, success criterion 5).
  - Light or Dark from the menu applies at once. It's kept over a reload and in a new tab, with no flash, even while the app's own script is held back (M1, M3).
  - A "dark" stored before this change opens dark, and a "light" one opens light on a dark device (M5).
  - Charts, dialogs, toasts, the search results, the menu and the sign-in screen follow the mode (M2).
- `pipeline.spec.ts` (K): at 1280px, the header and the user menu's button both fit (4.4).

### By hand

These can't be automated, because the tests never touch Supabase.

- **`npm run check` offline:** with the three settings in `.env` and the computer offline, `npm run check` passes (success criterion 1, N3, N8).
- **`npm run dev`:** with the settings in `.env`, it signs in as Alex Morgan with no connection (N1, C18).
- **`npm start` against Supabase:** with the person's settings in `.env` (N14, N15, C19, 3.7, success criterion 6):
  - The first start makes the tables and adds the sample data without the teammates, so records read "Added 12 Mar 2026".
  - A person added in Supabase's dashboard signs in, and a wrong password shows U2's message.
  - A reload stays signed in.
  - The console stays empty under the content security policy, and the network tab shows calls only to the app and Supabase.
  - Sign out returns to the sign-in screen.
- **Supabase's security advisor:** reports no table in `public` without row-level security (N16). Read it in Supabase's dashboard, or through the Supabase MCP server with the person's go-ahead.
- **After the merge, Render:** the Blueprint is made from `render.yaml` with the settings entered, it deploys once CI passes, `/api/health` answers, and sign-in works at the `onrender.com` address (N17, C21).
- **At the end of each phase:** ui-check runs (N12).
- **At the end of each phase:** the slowest unit tests, from `pytest --durations=10` and Vitest's timings, each take under a second.

### Success criteria

| Criterion | Proved by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | the stripped settings in `conftest.py` and `playwright.config.ts`; `test_sign_in.py` (no fetch unless it's the built app); `npm run check` offline with the settings in `.env` |
| 2. Signed out, every page shows sign-in and every route refuses | `test_open_routes.py`, `SignedIn.test.tsx`, `App.test.tsx`, `sign-in.spec.ts` |
| 3. Every record and activity shows who added it | `test_history.py`, `test_seed.py`, `RecordHistory.test.tsx`, `Timeline.test.tsx`, `sharing.spec.ts` |
| 4. Search finds by part of a name, in any case | `test_search.py`, `SiteSearch.test.tsx`, `search.spec.ts` |
| 5. The theme is remembered, and System follows the device | `colourMode.test.ts`, `UserMenu.test.tsx`, `colour-mode.spec.ts`, `user-menu.spec.ts` |
| 6. The built app runs here the way Render runs it | `test_web.py`, `build.spec.ts`, and `npm start` against Supabase by hand |
