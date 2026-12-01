This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Libraries to use:

- Frontend: React Router for pages, TanStack Query for server data, TanStack Table for the tables, Recharts for the charts, dnd-kit (core and sortable, with keyboard dragging) for the pipeline, React Hook Form with Zod for forms, Radix UI primitives for dialogs, menus and popovers, and Lucide for icons.
- Backend: FastAPI with Pydantic, SQLAlchemy Core and SQLite.
- `concurrently` runs the backend and frontend together.

Working offline:

- Nothing is loaded from the internet at runtime. The brand fonts (Instrument Sans, Instrument Serif and JetBrains Mono) are bundled with the `@fontsource` packages, not fetched from Google Fonts.

Accessible colours:

- The brand colours are used as-is for fills. Text, thin chart lines and icons use the darker shades listed in `docs/specs/design.md` (section 4.2), so they meet WCAG AA contrast. White text on Cerulean or Raspberry is used only at 14px semibold or bigger.
- Dark mode keeps the same fills and uses lighter text shades instead, also in section 4.2, so its text meets the same contrast rules on the dark surfaces. Every colour is a CSS custom property in `frontend/src/styles/tokens.css`, with a value for each mode, so switching mode needs no library.

Data rules that shape the database:

- Each deal stores a `position` within its stage, for the pipeline order, and a `furthest_stage`, for the dashboard funnel.
- A stage change is recorded as an activity of a fourth, system type, `stage_change`, linked only to the deal. It can't be edited or deleted on its own.
- The sample data builds every date relative to the day the seed runs, so follow-ups and late deals never go stale.

Prerequisites:

- Node.js and uv must be installed first. `docs/STATUS.md` lists both installs, with links for Mac, Linux and Windows, and `npm run dev` checks for both and says plainly which one is missing.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs Prettier, ESLint, ruff, tsc, ty, gitleaks and every test, and fails if any of them fails
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`npm install` also sets up a git pre-commit hook with lefthook (`lefthook.yml`), which formats the staged files and checks lint, types and gitleaks. GitHub Actions (`.github/workflows/ci.yml`) runs `npm run check:quick` on every push to any branch, after a gitleaks scan of every commit. It leaves out the end-to-end tests, which run only in `npm run check` on your own computer.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
