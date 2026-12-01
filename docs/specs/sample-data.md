# Spec: Sample data

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `platform.md` (filling a new database on first start, N1, and resetting it, N2), `records.md` (the records' fields, 2.1a).

## Decisions

- **C9. Sample dates are relative.** Fixed dates would make every follow-up overdue a month later. So the seed builds every date relative to the moment it runs, and dates nothing after that moment.
- **C12. The sample data is big enough for monthly charts.** With a handful of closed deals, most months would have 0 or 1 of each. So there are 60 deals: 18 open, 24 won and 18 lost, spread over the 12 months (2.6).

## 2.6 Sample data

20 organizations across at least 6 industries; 40 contacts, roughly a third at each status, most with an organization; 60 deals: 18 open across every open stage, 24 won and 18 lost spread over the past 12 months so that every month has some of each, several open deals expected to close in the next three months and 3 running late; and 80 notes, calls and emails, plus the stage changes that match each deal's history, with about 5 follow-ups due in the next week and 4 overdue. Names, companies and amounts read as real business data, ranging from $2,000 to $150,000. The records come from the mockup's data (`docs/mockups/shared/data.js`), so the app's figures match the mockup's, and every date is relative to the moment the seed runs (C9).
