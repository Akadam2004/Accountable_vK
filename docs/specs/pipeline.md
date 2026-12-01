# Spec: Pipeline

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `deals.md` (what a stage change does, 2.2, and the deal form), `design.md` (the stage colours, C3 and C13, the sidebar's icon rail and the pipeline's padding in 4.4, and the Late badge), `platform.md` (saving moves, N4, and moving cards by keyboard, N6), `search.md` and `users.md` (the search and the user menu in the top bar).

## Decisions

- **C11. The pipeline takes the full width.** Six 260px columns don't fit a laptop screen: at 1440px wide, Won and Lost would fall off the right edge. So on the pipeline page the sidebar shrinks to an icon rail and the columns stretch to fill the width, with Won and Lost a little narrower (P1).

## 2.4 Sections

**Pipeline** (`/pipeline`):

- **P1** Six columns in stage order, all visible on a screen 1280px wide or more: the sidebar shrinks to an icon rail on this page, the four open columns share the width equally, and Won and Lost are about four-fifths as wide.
- **P2** A board summary above the columns shows the open total value, the expected revenue, and the late deals' count and value in Raspberry text.
- **P3** Each open column's header shows the stage as a pill, the number of deals, the total value, the expected revenue, and a thin bar showing the column's share of the open value. Won and Lost show their count and value only.
- **P4** Cards in open columns show the deal name, organization, value, close date, probability (with a short bar in the stage colour) and expected revenue. Late cards carry the Late badge and their date in Raspberry text.
- **P5** Won and Lost list their deals as compact rows (name, organization, value and close date), in their column order like any other column (the sample data starts them newest first). The first 10 show, and "Show all 24" expands the list. Rows are dragged and dropped like cards.
- **P6** Drag a card to any place in any column. The figures update straight away, the move is saved in the background, and if the save fails the card goes back and a message says so. Moves are saved one after another, in the order they were made, so a failed move undoes only itself. Moves by two people at the same time are saved one after the other (3.2), and each lands after the card it was dropped below (2.2.5), even if the column has changed since the board was loaded.
- **P7** A "+" in each column header opens the new deal form with that stage set. The new card goes at the bottom of the column.
- **P8** Clicking a card, or pressing Enter on it, opens the deal page.

## 3.3 API

| ID | Method and path | Purpose |
|---|---|---|
| A4 | `POST /deals/{id}/move` with `{stage, after_id}` | Pipeline move to a place in a column: straight after the deal `after_id`, or at the top when it's null (2.2.5) |

## 4.6 Screens

**Pipeline:**

```
┌──┬─────────────────────────────────────────────────────────────────────┐
│▣ │ [⌕ Search organizations, contacts and deals]                   (AM) │
│  │ Pipeline [Open pipeline] [Expected revenue] [Late, 3]    [Add deal] │
│  ├──────────┬──────────┬──────────┬───────────┬─────────┬──────────────┤
│▤ │(New) 6 + │(Qual) 5 +│(Prop) 4 +│(Negot) 3 +│(Won) 24+│(Lost) 18 +   │
│  │$74K      │$140K     │$165K     │$253K      │$664K    │$412K         │
│▤ │$7.4K exp.│$35K exp. │$82.5K    │$189.8K    │Won, all │Lost, all     │
│  │▬──────── │▬▬─────── │▬▬▬────── │▬▬▬▬▬───── │time     │time          │
│▤ │┌────────┐│          │          │           │┌───────┐│┌───────┐     │
│  ││Name    ││  cards   │          │           ││row $K ││││row $K │     │
│▤ ││Org     ││          │          │           ││row $K ││││row $K │     │
│  ││$18,000 ││          │          │           ││Show   ││││Show   │     │
│  ││10% ▬── ││          │          │           ││all 24 ││││all 18 │     │
│  │└────────┘│          │          │           │└───────┘│└───────┘     │
└──┴──────────┴──────────┴──────────┴───────────┴─────────┴──────────────┘
```

Columns sit on `--strip` with 12px gaps, fill the height of the window, and each scrolls on its own. The summary figures are small panels; the late one has an alert icon and Raspberry text. Cards are `--panel` (white, or black in dark mode) with 8px corners: the name and organization, the Late badge at the top right when late, then the value in JetBrains Mono beside the close date, then the probability, its bar and the expected revenue. Won and Lost rows sit in one panel per column, divided by `--line`, with long organization names cut short with an ellipsis; long deal names wrap. A dragged card lifts with a stronger shadow, without tilting, and a gap opens where it will land.
