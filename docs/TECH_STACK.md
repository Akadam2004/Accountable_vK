This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend uses SQLAlchemy Core with no raw SQL: a local SQLite file for `npm run dev` and the tests, and Postgres on Supabase for the built app. Alembic migrations make and change the tables when the API starts, and a new database is filled with the sample data. The one exception to "no raw SQL" is the Postgres-only statements in migrations that SQLAlchemy has no construct for: turning on row-level security and revoking privileges.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, by email and password) and the shared Postgres database. The built app runs on Render's free plan as one web service, where FastAPI serves the built frontend and the API, described by `render.yaml`. `npm run dev` and the tests run on this computer without either, with a stand-in user. `docs/specs/deploy.md` and `docs/specs/users.md` have the details.

Libraries to use:

- Frontend: React Router for pages, TanStack Query for server data, TanStack Table for the tables, Recharts for the charts, dnd-kit (core and sortable, with keyboard dragging) for the pipeline, React Hook Form with Zod for forms, Radix UI primitives for dialogs, menus and popovers, Lucide for icons, and `@supabase/supabase-js` (its Auth client only) for signing in.
- Backend: FastAPI with Pydantic, SQLAlchemy Core, SQLite, psycopg 3 for Postgres (named in the address as `postgresql+psycopg://`), Alembic for migrations, and PyJWT with its `crypto` extra for checking sign-in tokens against Supabase's public keys.
- `concurrently` runs the backend and frontend together.

Working offline:

- `npm run dev` and the tests need no internet connection and never touch Supabase. The built app needs one, for Supabase, and loads nothing else from the internet at runtime. The brand fonts (Instrument Sans, Instrument Serif and JetBrains Mono) are bundled with the `@fontsource` packages, not fetched from Google Fonts.

Accessible colours:

- The brand colours are used as-is for fills. Text, thin chart lines and icons use the darker shades listed in `docs/specs/design.md` (section 4.2), so they meet WCAG AA contrast. White text on Cerulean or Raspberry is used only at 14px semibold or bigger.
- Dark mode keeps the same fills and uses lighter text shades instead, also in section 4.2, so its text meets the same contrast rules on the dark surfaces. Every colour is a CSS custom property in `frontend/src/styles/tokens.css`, with a value for each mode, so switching mode needs no library.

Data rules that shape the database:

- Each deal stores a `position` within its stage, for the pipeline order, and a `furthest_stage`, for the dashboard funnel.
- A stage change is recorded as an activity of a fourth, system type, `stage_change`, linked only to the deal. It can't be edited or deleted on its own.
- The sample data builds every date relative to the day the seed runs, so follow-ups and late deals never go stale.
- Every record stores who added it and who last changed it (`created_by`, `updated_by`, pointing to a `users` table the API keeps from each sign-in), and a `version` that goes up on every change, so a save can't overwrite someone else's.
- Every table is closed to Supabase's Data API: no privileges for `anon` or `authenticated`, and row-level security on with no policies.

Security:

- The API checks every request's sign-in token itself, against Supabase's public signing keys (asymmetric only), and takes the person from the token, never from the request.
- The built app sends a content security policy that allows scripts only from its own address.

Prerequisites:

- Node.js and uv must be installed first. `docs/STATUS.md` lists both installs, with links for Mac, Linux and Windows, and `npm run dev` checks for both and says plainly which one is missing.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs Prettier, ESLint, ruff, tsc, ty, gitleaks and every test, and fails if any of them fails
- `npm run format` fixes the formatting
- `npm run seed` resets the local database to the sample data
- `npm start` builds the app and runs it on this computer the way Render does, against Supabase

`npm install` also sets up a git pre-commit hook with lefthook (`lefthook.yml`), which formats the staged files and checks lint, types and gitleaks. GitHub Actions (`.github/workflows/ci.yml`) runs `npm run check:quick` on every push to any branch, after a gitleaks scan of every commit. It leaves out the end-to-end tests, which run only in `npm run check` on your own computer.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
