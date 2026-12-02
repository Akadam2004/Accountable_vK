# Ideas

A place to collect, discuss and order ideas for what Accountable does next. Nothing here is built or promised, and it isn't the spec: `docs/spec.md` describes the product as it is. An idea that's agreed becomes a change, with its own folder `docs/changes/<branch name>/` holding an `intent.md` and a `plan.md`, and the spec is updated by that change.

## How an idea moves

1. **Raw:** written down in a line or two, under "Ideas", with no commitment.
2. **Discussed:** the problem it solves, who it's for and what it costs are written under it, and the open questions are answered.
3. **Phased:** put in a phase below, in the order it will be built.
4. **Started:** it has a change folder, and its line here links to it. When it's merged, its line moves to "Done".

## Ideas

Each idea is a short heading, a line on the problem it solves, and open questions. The first ones come from "Not in Accountable yet" in `docs/spec.md`, so they're the things the product has already said it doesn't do.

Under each one: its **risk** (how likely it is to break what works or expose data), its **fit** (how much of today's code it reuses; low means it works against a recorded decision or something hard-coded), what it **needs first**, and its **open questions**. The number in brackets is its place in the build order under "Phases". Three ideas are split in two, because their halves carry very different risk.

### Team and access

- **Roles and permissions** (4): today everyone who can sign in can do everything.
  - Risk medium, fit high. The `users` table already holds only real people on Supabase (C17, C24, which kept the made-up teammates out so that roles wouldn't have to leave them out). The check belongs in the `/api` router, like sign-in (3.6), and the test that checks every route for a 401 can check roles too.
  - A role lives in Accountable's own `users` table, never in Supabase's user metadata, which people can change for themselves (C17).
  - Needs first: the history of who did what (3), so that giving someone a role is recorded.
  - Open questions: which roles (admin and member? read-only?), and how the first admin is set.
- **Adding people in the app** (6): today people are added in Supabase's dashboard.
  - Risk medium to high, fit medium. Adding people through Supabase needs its secret key on the server: a new secret setting, entered in Render by hand (N13), with gitleaks keeping it out of the code and the browser never seeing it. Invitations need email that's actually delivered.
  - A "deactivated" flag in `users` could lock someone out at once, rather than when their token expires up to an hour later (U6).
  - Needs first: roles (4), since only an admin should add people, and the email set up for password reset (5).
  - Open questions: invite by email link or set a first password? What happens to a removed person's records (they keep showing their name, U6)?
- **Resetting a password, and signing in with a magic link** (5).
  - Risk low to medium, fit high. Supabase Auth and `@supabase/supabase-js` do both. It needs a reset screen, the app's address among Supabase's allowed redirect addresses, and real email: Supabase's built-in email is meant for testing and allows only a few emails an hour, so a mail provider (SMTP) is set up in Supabase. The stand-in sign-in (U8) doesn't change, and the end-to-end tests stay offline (N8).
  - Needs first: nothing in the code. It can come earlier on its own if the team needs it.
  - Open question: which mail provider.
- **Signing in with Google** (7).
  - Risk medium, fit medium. It needs a Google Cloud sign-in client, Google turned on in Supabase, a check of the content security policy (3.7), and a decision on someone who has both a password and a Google account with the same email.
  - Needs first: roles (4), so that a Google account nobody invited gets no access.
- **A full history of who did what** (3): today a record keeps only who added it and who last changed it.
  - Risk low to medium, fit high. A new table, written in the same transaction as each change. The record queries in `backend/crm/` are plain functions that take a connection (3.4), so each one can write its history line beside its change.
  - Built early, so every later feature records history from its first day rather than having it added afterwards. Live updates (11) are built on it.
  - The main risk is a change that doesn't write history: a pipeline move, Mark done, or the links a delete clears. A test should check that every route that changes data writes it.
  - Open questions: whether stage-change entries (C5) stay as they are beside it; who can see the history.
- **Seeing other people's changes as they happen** (11): today they show when a page opens, after your own next change, or when the window comes back into focus.
  - Risk medium, fit medium. Supabase Realtime can't see the tables, because they're closed to its roles (C22). So the browser asks the API every few seconds for "what changed since", read from the history (3), and refreshes only what changed. That works on Render's free plan.
  - Needs first: the history (3).
- **Teammates in different time zones each seeing their own day** (parked): today everyone shares the team's day (C23).
  - Risk high, fit low. C23 stores every time in the team's zone with no zone of its own, and says changing that would shift how every stored time reads. It would mean changing every stored time in the live data, and rewriting "today", "this month" and Late in the API and the browser.
  - Parked: one small team rarely spans time zones. Reconsider if it does.

### Data

- **Importing data** (9), the second half.
  - Risk medium, fit medium to high. Imported records are checked by the same field rules as the forms (`backend/crm/fields.py`). They're added by the person importing, at `version` 1, with history (3). Deals are placed in their columns under the pipeline lock (3.2).
  - Needs first: export (2), for the file's layout; roles (4), since it's for admins.
  - Open questions: how a duplicate is spotted (same name? same email?), and how an organization named in the file is matched to one that exists.
- **Moving the data in a copy on this computer to the shared one on Supabase** (10).
  - Risk low once export and import exist, fit high. Export from `npm run dev`, then import into the built app. There's no separate copy from one database to the other, which would write straight into the team's live data and could bring the made-up teammates with it (C24).
  - Needs first: export (2) and import (9).
  - Open question: who added each record, and the stage-change history, don't come across. Is that acceptable?
- **Tags** (8), the first half of tags or custom fields.
  - Risk low to medium, fit high. New tables for tags and which records carry them, each closed to Supabase's Data API in the migration that makes it (N16). A tag picker in the forms, a tag filter kept in the address like the others (T6), and a column in the export.
  - Open questions: one set of tags for every kind of record, or one per kind? Who can make a new tag?
- **Custom fields** (12), the second half.
  - Risk medium to high, fit medium. Fields an admin defines mean forms, table columns, search and export built from a list held in the database, rather than written in the code.
  - Needs first: roles (4), tags (8), which set the pattern for extra data on a record, and import (9).
  - Open questions: which kinds of field (text, number, date, a choice)? Can one be required?
- **Changing the pipeline stages** (13).
  - Risk high, fit low. The six stages are written into the code in many places:
    - the database's checks (`backend/db.py`), the stage rules (`backend/crm/stages.py`) and `frontend/src/lib/stages.ts`;
    - the stage colours and their contrast tests (C3);
    - the funnel's fixed order (C4) and each stage's usual probability (2.1e);
    - Won and Lost's own rules (2.1g, 2.2.2);
    - six columns fitting a 1280px screen (P1);
    - and the stage names stored in every past stage-change entry.
  - A lower-risk first step: renaming stages only, with adding, removing and reordering later.
  - Needs first: roles (4), since it's for admins.
- **Currencies other than US dollars** (14).
  - Risk high, fit low. A deal's value is whole US dollars (2.1a, 3.2), and every total on the dashboard and the pipeline adds values up. Mixing currencies needs exchange rates from somewhere outside, which `npm run dev` can't reach (N3).
  - A lower-risk first step: one team currency other than US dollars, a setting and its symbol. Mixed currencies come later, if ever.

### Reach

- **A layout for phones** (16).
  - Risk medium, fit medium. It touches every screen, dragging pipeline cards by touch, and the end-to-end tests that measure screens at 1280px.
  - Done once the screens from the earlier phases exist, so each is adapted once. Screens added after it are built for phones from the start.
- **Email, calendar or phone integrations** (18).
  - Risk high, fit low. Each person connects their own account, their access tokens are kept as secrets, and mail and events are fetched in the background. Render's free plan sleeps after 15 minutes without visits (N17), so nothing runs in the background, and it would likely need a paid plan or a separate worker. `npm run dev` and the tests have to stay offline (N3, N8).
  - Needs first: roles (4), the history (3) and live updates (11).
- **Reports beyond the dashboard** (15).
  - Risk low to medium, fit high. Reports only read, and Recharts is already in use.
  - Built after changing the stages (13) and currencies (14), which change the sums a report is made of, so reports are built once. It can come earlier if the team needs it, at the cost of redoing those parts.
  - Open question: which reports? Needs scoping first.
- **AI features** (17).
  - Risk medium to high, fit medium. The API would call the AI service itself, so the content security policy doesn't change. But it needs a key, it sends customer data to an outside service, and it has to stay off under `npm run dev` and the tests (N3, N8).
  - It does more with more to read: the history, organization timelines and custom fields.
  - Open question: which features? Needs scoping first.

### Records


### New ideas

Add them here as they come up.

## Phases

Proposed, ordered so that each phase builds on the one before: quick wins that only read, then the groundwork other ideas need, then ideas that add to the data, then the ones that change what's already there, and last the ones that reach across every screen or out to other services. Within a phase, the ideas are in build order. Nothing is agreed yet.

| Phase | Ideas | Why this order | Status |
|---|---|---|---|
| 0. Before anything | Check that "Allow new users to sign up" is off in Supabase (Authentication, then Sign In / Providers) | It's on by default in Supabase, and nothing says it was turned off here. If it's on, anyone can sign themselves up through Supabase's sign-in service with the publishable key every browser has, and then do everything in Accountable. A setting only the owner can check, no code. Phases 3 and 4 rely on it staying off. | Done: checked by the project owner, sign-ups are off |
| 1. Quick wins | 1 Organization timeline, 2 Export | Only read, no migrations, and they reuse what's there | Done: [`org-timeline-export`](changes/org-timeline-export/) |
| 2. Groundwork | 3 History of who did what, 4 Roles | Every later change records history and checks the role from its first day, rather than having them added afterwards | Proposed |
| 3. Team access | 5 Password reset and magic link, 6 Adding people, 7 Google sign-in | They need roles, and share the sign-in screen and email that's delivered | Proposed |
| 4. Grow the data | 8 Tags, 9 Import, 10 Moving local data to Supabase, 11 Live updates | New tables only, existing ones untouched. Moving local data comes free with export and import, and live updates read the history | Proposed |
| 5. Change the model | 12 Custom fields, 13 Changing the stages, 14 Currencies | Each changes existing tables and the dashboard's sums, so it's done once roles, history and export are there to protect it, one per change, never two at once | Proposed |
| 6. See and reach | 15 Reports, 16 Layout for phones, 17 AI features, 18 Email, calendar and phone | Built once the data model has settled, so reports and phone screens are made once. The last two need outside services and the most new infrastructure | Proposed |
| Parked | 19 Teammates in different time zones | Works against how every time is stored (C23), for little gain on one small team | Parked |

### Rules for every phase

- One idea per branch, each with its `intent.md` and `plan.md`, the spec updated in the same change, and `npm run check` run before the merge, as today.
- From phase 2 on, every new way of changing data writes history and checks the person's role. Every new field goes in the export, and in the import once it exists.
- Migrations only add, and never edit one that's merged (C25). Each new table or database function is closed to Supabase's Data API in the migration that makes it (N16).
- Before a phase 5 migration reaches Supabase: copy the database first (a `pg_dump`), and try the migration on a copy of real data, as the `multi-user` change did with a real `data/accountable.db`.
- Anything that needs an outside service (a mail provider, Google, an AI service, email or calendar) is off or stood in for under `npm run dev` and the tests, which stay offline (N3, N8).

## Done

- **A timeline for an organization** (1) and **exporting data** (2): an organization's page shows every activity on its contacts and deals, and each table and the user menu export CSV files. Its record is [`docs/changes/org-timeline-export/`](changes/org-timeline-export/).
- `multi-user` (sign-in, search and a user menu) is deployed, and its record is `docs/changes/multi-user/`.
