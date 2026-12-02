# Intent: an organization's timeline, and exporting data

Phase 1 of `docs/IDEAS.md`: ideas 1 (a timeline for an organization) and 2 (exporting data). They only read data and need no migration, so they're the safest place to start. The decisions below were agreed with the project owner in an interview before this was written.

## Problem

To see what happened lately with a company, you open each of its contacts and each of its deals in turn, and piece their timelines together in your head. An organization's page shows its contacts and deals, but nothing that happened with them.

And there's no way to get the data out of Accountable: not into a spreadsheet, not as a backup, and not into the shared copy on Supabase. Importing data and moving a local copy to Supabase (ideas 9 and 10) both need an export to start from.

## Proposed outcome

**An organization's timeline.** An organization's page shows one timeline of every activity on its contacts and its deals, stage changes included, newest first. It sits at the bottom of the page's right column, under Contacts and Deals, so nothing on the page today moves. It works like the timeline on a contact or deal page: you can log an activity from it, and edit, delete and mark done the entries on it.

- Each entry links to the contact and the deal it's on, since neither is the page you're on.
- An activity on a contact at one organization and a deal at another shows on both organizations' timelines.
- The timeline follows today's links: if a contact moves to another organization, their activities move with them.
- An activity must be on a contact or a deal (spec 2.1a), so logging from an organization's page starts with neither picked. The contact and deal pickers list this organization's own first, under its name, then "Everyone else", as the deal form's contact picker does (C10). Saving with neither picked shows the usual "Link the activity to a contact, a deal or both."

**Export.** Two ways to download CSV files, which open in Excel, Numbers and Google Sheets:

- **Export on each table.** The Organizations, Contacts and Deals tables each get an "Export" button in their header row, before the Add button. It downloads the rows the table shows, after its search and (on Contacts) its status filter, in the table's sort order: what you see is what you get.
- **"Export all data"** in the menu under your initials downloads one .zip holding four CSV files, one each for organizations, contacts, deals and activities, with every record. It's a backup, and the file that importing will read later.

What's in the files:

- **Every field** of the record (spec 2.1a), not just the table's columns, plus who added it and when, and who last changed it and when (2.1b). Each record's ID comes first, and a linked record shows as both its name and its ID, so a later import can tell apart two records with the same name.
- **Plain values that a spreadsheet can work with:** amounts as whole numbers (125000, not "$125K"), dates as 2026-03-12, and times as 2026-03-12 09:12 in the team's time (C23). Stages, statuses and types are written as the app shows them ("Negotiation", "Lead", "Call"), and done as Yes or No.
- **Safe to open:** text that a spreadsheet would run as a formula, such as text starting with "=", is written so that it shows as text instead.
- **Accents intact** in Excel, which needs to be told the file is UTF-8.

## Constraints

- No migrations, and no change to how records are saved: both features only read.
- New API routes need a sign-in like every other (U1). Anyone signed in can export, since everyone can do everything until roles come (idea 4).
- `npm run dev` and the tests still work offline (N3). The built app's downloads work under its content security policy (3.7) with nothing in the console (N7).
- The brand, the keyboard and accessibility rules hold as everywhere else (N6, section 4 of the spec), in light and dark mode.
- Phase 0 is done: the project owner has checked that "Allow new users to sign up" is off in Supabase, so only people added there can sign in and export.

## Not in this change

- Importing data, and moving a local copy's data to Supabase (ideas 9 and 10).
- Choosing which columns to export, or formats other than CSV (no Excel files or PDFs).
- Exporting from the dashboard or the pipeline.
- An activity on the organization itself, with no contact or deal.
- Roles, or limiting who can export.

## Success criteria

1. An organization's timeline shows every activity on its contacts and its deals, stage changes included, newest first, with each entry linking to its contact and its deal.
2. An activity on a contact at one organization and a deal at another shows on both organizations' timelines, once on each.
3. The timeline follows today's links: after a contact moves to another organization, their activities show on the new one's timeline and not the old one's.
4. Log activity, Edit, Delete and Mark done work on an organization's timeline as they do on a contact's or a deal's. Logging starts with no contact or deal, and lists the organization's own first.
5. Export on the Organizations, Contacts and Deals tables downloads exactly the rows the table shows, in the order it shows them, with every field.
6. "Export all data" downloads a .zip with four CSV files holding every organization, contact, deal and activity.
7. The files open in Excel, Numbers and Google Sheets with accents intact, amounts as numbers and dates as dates.
8. No cell in an exported file runs as a formula when it's opened.
9. Both exports work the same in the built app under `npm start`, under its content security policy, with nothing in the console.
10. Both features work by keyboard and pass the accessibility checks in light and dark mode, and `npm run check` passes.
