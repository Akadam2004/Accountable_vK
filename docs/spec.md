# Spec: Accountable

This file describes Accountable as it is today, in short: the problem it solves and what it does. The detail of each part, what it does and how it's built, lives in one area file per product area in `docs/specs/`, listed in the index below. Read this file first, then the area files for the areas you're working on. A change updates the area files it affects, and this file when the summary or the index changes, on its own branch, so that once the change is merged, the spec still describes the whole product with that change in it. Each change's intent and plan are kept in `docs/changes/<branch name>/`. They record how the product got here; the spec says what it is.

The look follows the `brand` skill and section 4 (`docs/specs/design.md`). The stack is in `docs/TECH_STACK.md`.

Each requirement has an ID. The decisions are **C1** to **C28**. The other requirements carry a bold tag such as **2.1c**, **D1**, **T2**, **R3**, **P4**, **N5**, **M2**, **U3**, **S1**, **E1** or **A6**. Sections that hold one requirement or a design (2.6, 3.1, 3.2, 3.4 to 3.7 and 4.1 to 4.7) use their section number. Code, tests and past plans cite these IDs, so they aren't reused or renumbered. A new requirement takes the next free ID in its section.

Each ID lives in one area file, and the index says which. The one exception is 4.6, the screens, which is split by screen so that each sits in its own area's file. A new requirement goes in the area file it belongs to, and a new area gets its own file in `docs/specs/` and a row in the index.

The decisions shape the requirements, each with its reason, and each sits in the area file it shapes. The technical ones are also in `docs/TECH_STACK.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small sales team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

**Who uses it:** a small sales team, every day. Each person signs in with their own email and password, and everyone works on the same organizations, contacts, deals and activities, each showing who added it. Supabase keeps the data and signs people in, and Render runs the app on the web. No other systems are involved.

**Five sections:**

| Section | What it's for |
|---|---|
| Dashboard | The landing page: how sales are going at a glance, and the follow-ups that are due |
| Organizations | The companies we do business with, each with its contacts and deals |
| Contacts | The people we deal with, including leads and customers, each with a timeline |
| Deals | The potential sales, each with its stage, value, close date and timeline |
| Pipeline | The deals as cards on a board, one column per stage, moved by dragging |

**On every page:** a top bar with a search that finds any organization, contact or deal, and a menu under your initials for the theme (light, dark or system), exporting all data and signing out.

**Four kinds of record** (fields in 2.1):

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with, usually at an organization, with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal:** a potential sale, with an organization and a main contact, moving through six stages: New, Qualified, Proposal, Negotiation, Won and Lost.
- **Activity:** a note, call or email that happened, or needs to happen, with a contact, a deal or both, with an optional follow-up date. Stage changes are recorded as activities too (C5).

Each person who signs in is a **user**, with a name and initials (U5). Every record keeps who added it and who last changed it.

## 1. Scope

Accountable runs on the web for a small team: one web service on Render's free plan, with its data in Postgres on Supabase, reached from a browser by anyone on the team once they've signed in. Everyone can do everything. It has light and dark modes and a System choice, the default, that follows the device's setting, for a desktop or laptop screen 1280px wide or more. It has the five sections, the four kinds of record, search, sign-in, sample data, and three commands: one to start a copy on this computer, one to reset that copy, and one to run the built app on this computer the way Render runs it.

The copy that `npm run dev` starts runs on Mac, Linux and Windows with no internet connection. It uses its own SQLite file, the sample data and a stand-in user, and never touches Supabase. The built app, on Render or under `npm start`, needs an internet connection, for Supabase.

**Not in Accountable yet:**

- Roles and permissions: everyone who can sign in can do everything
- Signing up, or adding people, in the app: people are added in Supabase's dashboard
- Signing in with Google or a magic link, or resetting a password
- A full history of who did what: each record keeps only who added it and who last changed it
- Seeing other people's changes as they happen: they show when a page opens, after your own next change, or when the window comes back into focus
- Teammates in different time zones each seeing their own day: everyone shares the team's day (C23)
- Moving the data in a copy on this computer to the shared one on Supabase
- A layout for phones
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields
- Changing the pipeline stages
- Importing data

## Index

One file per product area, in `docs/specs/`. Each keeps the spec's section numbers (2 for requirements, 3 for the technical design, 4 for the design), holding only its own area's part of each section.

| Area file | What it covers | IDs |
|---|---|---|
| [`dashboard.md`](specs/dashboard.md) | The dashboard: revenue won, the charts, the open pipeline, follow-ups and recent activity | D1 to D9, A7, 4.6 (Dashboard) |
| [`organizations.md`](specs/organizations.md) | Organizations: their table, their page, deleting one and their API | 2.3b, T3, R1, R6, A1 |
| [`contacts.md`](specs/contacts.md) | Contacts: their table and status filter, their page, deleting one and their API | 2.3c, T4, R2, A2 |
| [`deals.md`](specs/deals.md) | Deals: probability, the close date, stage changes, the furthest stage, the main contact, their table, their page, deleting one and their API | C4, C6, C7, C10, 2.1e, 2.1g, 2.2.1 to 2.2.6, 2.3d, T5, R3, A3 |
| [`pipeline.md`](specs/pipeline.md) | The pipeline board: its columns, cards and summary, and moving deals by drag or keyboard | C11, P1 to P8, A4, 4.6 (Pipeline) |
| [`activities.md`](specs/activities.md) | Activities: notes, calls, emails and stage-change entries, what they're linked to, the timeline and their API | C5, 2.1f, 2.1i, 2.3e, R4, A5 |
| [`records.md`](specs/records.md) | What the four records share: their fields, who added and changed them, the field rules, saves that can't overwrite someone else's, the delete dialog, the tables and the record pages | C26, 2.1a to 2.1d, 2.1h, 2.3a, T1, T2, T6, R5, A6, 4.6 (Tables, Record pages) |
| [`users.md`](specs/users.md) | Sign-in and users: the sign-in screen, staying signed in and signing out, names and initials, recording who added and changed each record, the stand-in user, and the user menu | C17 to C19, U1 to U9, A11, A13, 3.6, 4.6 (Sign-in) |
| [`search.md`](specs/search.md) | The search in the top bar, across organizations, contacts and deals | C20, S1 to S6, A12, 4.6 (Search results) |
| [`sample-data.md`](specs/sample-data.md) | The sample data, its made-up teammates and its dates | C9, C12, C24, 2.6 |
| [`colour-mode.md`](specs/colour-mode.md) | Light, dark and System: choosing the theme in the user menu, following the device, remembering the choice, and how the mode is applied | C14 to C16, M1 to M5, 3.5 |
| [`design.md`](specs/design.md) | The look of every screen: fonts, colours and contrast, stage colours, type, layout and the top bar, components and words | C1 to C3, C13, 4.1 to 4.5, 4.7 |
| [`platform.md`](specs/platform.md) | How it runs and how it's built: start and reset, offline, saving, speed, keyboard, errors, tests, checks, hooks, CI and subagents; the libraries, the database and its migrations, the API's conventions and the code layout | C8, C25, N1 to N12, 3.1, 3.2, 3.3 (A8 to A10), 3.4 |
| [`export.md`](specs/export.md) | Export: the Export button on each table, Export all data, what's in the files and the export API | C27, C28, E1 to E7, A14, A15 |
| [`deploy.md`](specs/deploy.md) | The built app: Supabase, Render, `npm start`, the settings, the security headers, and keeping Supabase's Data API away from the tables | C21 to C23, N13 to N17, 3.7 |

A change to what's on screen usually touches `design.md` too, a change to the database, the API or how the app runs or is tested usually touches `platform.md`, and a change to how the built app runs on Render or Supabase touches `deploy.md`.
