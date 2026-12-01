# Spec: Sample data

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `platform.md` (filling a new database on first start, N1, and resetting it, N2), `deploy.md` (filling Supabase on the built app's first start, N15), `users.md` (the stand-in user, C18), `records.md` (the records' fields, 2.1a and 2.1b).

## Decisions

- **C9. Sample dates are relative.** Fixed dates would make every follow-up overdue a month later. So the seed builds every date relative to the moment it runs, and dates nothing after that moment.
- **C12. The sample data is big enough for monthly charts.** With a handful of closed deals, most months would have 0 or 1 of each. So there are 60 deals: 18 open, 24 won and 18 lost, spread over the 12 months (2.6).
- **C24. Made-up teammates live only in a local copy.** Every record shows who added it, so the sample records on this computer need people too: four made-up teammates, with `example.com` emails, none of them a Supabase user. Only the stand-in sign-in uses one of them, on this computer and in the tests (C18). The shared copy on Supabase gets the sample data without them. Its `users` table then only ever holds real people who have signed in, so nothing built on it later, such as roles or a list of the team, has made-up people to leave out. Its sample records show no one as having added them ("Added 12 Mar 2026", 4.7).

## 2.6 Sample data

20 organizations across at least 6 industries; 40 contacts, roughly a third at each status, most with an organization; 60 deals: 18 open across every open stage, 24 won and 18 lost spread over the past 12 months so that every month has some of each, several open deals expected to close in the next three months and 3 running late; and 80 notes, calls and emails, plus the stage changes that match each deal's history, with about 5 follow-ups due in the next week and 4 overdue. Names, companies and amounts read as real business data, ranging from $2,000 to $150,000. The records come from the mockup's data (`docs/mockups/shared/data.js`), so the app's figures match the mockup's, and every date is relative to the moment the seed runs (C9).

In a local copy, four made-up teammates (C24) added the records and made their changes between them, each appearing as who added and who last changed some of every kind of record: Alex Morgan, the stand-in user (C18), Jordan Blake, Maya Collins and Theo Ward. Each stage change was made by one of them. `npm run dev` and `npm run seed` put the sample data, with the teammates, in the local SQLite file only. The built app puts it in Supabase without them, once, the first time it starts on an empty database (N15).
