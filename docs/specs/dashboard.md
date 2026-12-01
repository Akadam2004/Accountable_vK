# Spec: Dashboard

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `deals.md` (each stage's usual probability, 2.1e, and the furthest stage behind the funnel, C4), `activities.md` (follow-ups and logging an activity), `users.md` (who added an activity, U7, and the user menu in the top bar), `search.md` (the search in the top bar), `design.md` (colours, type, components and words), `colour-mode.md` (the charts in dark mode).

## 2.4 Sections

**Dashboard**, the landing page at `/`:

- **D1** Revenue won: the total won in the last 12 months as the page's largest figure, with the number of deals won and the win rate (won ÷ (won + lost), by count). Beside it, revenue won this month with the change on last month, and the monthly average.
- **D2** Line chart: the running total of revenue won over the last 12 months, by close date, one point per month. Each point's tooltip gives that month's revenue and the total so far.
- **D3** Open pipeline: one bar split by open stage, each part sized by its value, with its amount inside when the whole amount fits and nothing inside when it doesn't (it's never cut off, at 1280px wide or at any width), and under it a shorter bar on the same scale split by expected revenue (the sum of value × probability over open deals). The totals sit at the right of each bar. A key under them gives each stage's deal count, usual probability and expected revenue.
- **D4** Funnel: the value of deals that reached each stage, New through Won, for deals created in the last 12 months, drawn as one bar per stage joined by bands, with the share that carried on to the next stage.
- **D5** Bar chart: deals closed per month for the last 12 months, won above a centre line and lost below it.
- **D6** Follow-ups: a column down the right of the page with the number overdue as a Raspberry badge in its heading. Activities with a follow-up date that aren't done, in three groups (Overdue, Today and Coming up), soonest first, each with a "Mark done" checkbox and the name of who added it (U7). A "Log activity" button under the list opens the activity form in a side panel.
- **D7** Recent activity: the 10 newest activities of any type, across the full width in two columns, each linking to its contact or deal and showing who added it (U7).
- **D8** The 12 months: every figure for the last 12 months covers this calendar month and the 11 before it. Closed deals count by close date, from the first day of the earliest month up to today, and the funnel counts deals by the day they were created.
- **D9** Mark done: the box pulses while the change saves and ticks once it's saved (N4). The follow-up then stays in the list, struck through, for about a second and fades out, and a toast says "Marked done: Call Dana about the revised quote" with an Undo that brings it back. Keyboard focus moves to the next follow-up. If the save fails, the box stays unticked and the error shows.

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A7 | `GET /dashboard` | Every dashboard figure in one response |

## 4.6 Screens

**Dashboard**

```
┌──────────────────────────────────────────────────────────────────────┐
│ [⌕ Search organizations, contacts and deals]                    (AM) │
│                                                                      │
│ Dashboard                                                            │
│ Good morning. Here's where... (Serif)      All amounts in US dollars │
├─────────────────────────────────────────────┬────────────────────────┤
│ Revenue won in the last 12 months  Won this │ Follow-ups  [4 overdue]│
│ $664,000  (hero)                   month    │ Overdue                │
│ 24 deals won. 57% of the 42 ...    $96,000  │ [ ] Call Dana ...  late│
│                                    Monthly  │ Today                  │
│ running total, line + soft area    average  │ [ ] Agree terms ...    │
│ ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾  │ Coming up              │
├─────────────────────────────────────────────┤ [ ] Send proposal ...  │
│ Open pipeline                      18 deals │                        │
│ Value    [New|Qualified|Proposal|Negot.] $  │                        │
│ Expected [N|Q|Prop |Negot.]              $  │                        │
│ key: stage, deals at %, expected            │ Log activity           │
├──────────────────────────────┬──────────────┴────────────────────────┤
│ Funnel, last 12 months       │ Deals closed by month                 │
│ ▌▒▒▌▒▒▌▒▒▌▒▒▌  New → Won     │ won above the line, lost below        │
├──────────────────────────────┴───────────────────────────────────────┤
│ Recent activity: 10 newest, in two columns                           │
└──────────────────────────────────────────────────────────────────────┘
```

Chart details: every chart colour is a token, so the charts follow the mode. Gridlines in `--line`, axis labels in `--ink-muted` 12px, tooltips as small `--raised` panels with the full amount, no legend where a direct label will do. The running-total line is drawn in `--sea-green-text` at 2px so it passes contrast, with a point per month and the latest total labelled, over a Sea Green area at 15% opacity. The pipeline strip's parts are 2px apart; parts wide enough carry their value inside, and every part has a tooltip. The funnel's bars are in the stage colours (Won in `--won`), joined by bands in the earlier stage's tint, with the share that carried on written on each band and the value and deal count under each bar. The closed-deals chart uses Sea Green for won and `--lost` for lost, with a legend that says which side is which, and the month under the pointer gets a faint band, `--ink` at 5% outlined in `--field-line`.
