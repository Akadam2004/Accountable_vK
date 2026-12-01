# Spec: Deploy

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds the built app: Supabase, Render, `npm start`, the settings, the security headers, and keeping Supabase's own access away from the tables.

Related: `platform.md` (`npm run dev`, the tests, CI, the database, its connection and its migrations, 3.2), `users.md` (signing in with Supabase and checking tokens, 3.6), `sample-data.md` (what a new database is filled with).

## Decisions

- **C21. One web service serves the app and the API.** The app runs as one service on Render's free plan, at one address. FastAPI serves the built frontend as well as the API under `/api`, so the browser talks to one origin, and the API needs no rules for calls from other origins. Any address that isn't under `/api` and isn't one of the built frontend's files gets the app's page, so links to records and a reload work.
- **C22. Supabase's Data API can't reach the tables.** Supabase's Data API serves a table in the `public` schema to anyone holding the publishable key, which every browser that opens the app has, when its `anon` and `authenticated` roles have been granted the table and row-level security doesn't stop them. Supabase has stopped granting those roles new tables by default, but older projects and settings may still do it. Accountable's own API is the only way in, so the migration that makes a table closes it both ways: it revokes every privilege on it from `anon` and `authenticated`, and turns on row-level security with no policies. The API connects as the user that owns the tables, which neither limits.
- **C23. Today is the team's day.** Render's computers run on UTC, so "today", "this month" and "late" would turn over at the wrong hour for the team. So the built app runs in the team's time zone, set by `TZ` in `render.yaml`, such as `America/New_York`. The API tells the browser that zone (A11), so a teammate whose computer is set to another zone still sees the team's day, in labels such as "Today" and the Late badge as well as in the API's figures. Times are stored in the team's time zone with no zone of their own, so `TZ` is set once and left alone: changing it later would shift how every time already stored reads.

## 2.5 Non-functional requirements

- **N13 Settings:** the built app needs three settings: `DATABASE_URL` (the connection string for Supabase's session pooler), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. On this computer they're in `.env`, which git ignores. On Render they're entered in Render's dashboard and never written in `render.yaml`. Render asks for them only when the Blueprint is first set up, so a setting a later change adds has to be entered in Render's dashboard by hand. If one is missing, the built app says which and stops. The browser gets only the Supabase URL and the publishable key. `npm run dev`, `npm run seed`, the tests and CI don't use them, with or without them in `.env`.
- **N14 `npm start`:** builds the frontend, then starts the built app on this computer the way Render runs it (C21, 3.7), against Supabase with the settings in `.env`, at `http://localhost:8000`, checking first that port 8000 is free. It signs in with Supabase, never as the stand-in. It uses the same database as Render, so what's done in it is real, and its migrations change that database. It sends the same security headers as Render's, so it's where the content security policy is seen at work, and its console stays empty under it (N7).
- **N15 First start:** when the built app starts on a database with no tables, the migrations make them and it fills them with the sample data (2.6), without the made-up teammates (C24). After that it never adds sample data again, even if every record is deleted.
- **N16 Data API:** every table, Alembic's own `alembic_version` included, is closed to Supabase's Data API (C22): no privileges for `anon` or `authenticated`, and row-level security on with no policies. A table a later change adds is closed in the migration that makes it. So is any database function a later change adds, by revoking `EXECUTE` on it from `PUBLIC`, `anon` and `authenticated`, since Postgres lets everyone run a new function. Supabase's security advisor reports no table in `public` without row-level security.
- **N17 Render:** `render.yaml` describes one web service on Render's free plan, in the Render region nearest the Supabase project, in the team's time zone (`TZ`, C23).
  - Python comes from the repo's `.python-version` (3.12, so Render takes its latest patch release), uv is there because `uv.lock` is at the repo root, and the frontend is built with the Node version `package.json` asks for.
  - The service starts the built app, and Render checks it at `/api/health` (A8).
  - Render deploys `main` only once its CI checks pass (`autoDeployTrigger: checksPass`, N11), and the app answers at its `onrender.com` address.
  - On the free plan it sleeps after 15 minutes without visits and takes about a minute to wake.

## 3.7 Deploy

The built app is one process: uvicorn runs FastAPI, which serves the API under `/api` and the built frontend at every other address (C21). When it starts, it runs the migrations (3.2), fetches Supabase's signing keys (3.6) and, on a new database, adds the sample data (N15), before it answers. It listens on the port Render gives it in `PORT`, or 8000 under `npm start`. `DATABASE_URL` is the session pooler's connection string from Supabase's Connect dialog, on port 5432, since the direct connection is IPv6 only on Supabase's free plan and Render can't reach it.

Every response from the built app carries these headers (C19):

- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' <SUPABASE_URL>; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`

Scripts come only from the app's own address, so the theme script is a file rather than inline (3.5). Styles allow `'unsafe-inline'` because the charts and the Radix components set styles on elements. Images and fonts allow `data:` because the build may inline a small file that way. `frame-ancestors 'none'` stops other sites showing the app in a frame. `npm run dev` doesn't send these headers, since Vite's development server runs inline scripts of its own.
