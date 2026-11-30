# Light mode against `main`

Success criterion 4: light mode on this branch matches `main` pixel for pixel, apart from the right end of the header row, where the toggle sits.

**Result: it matches.** Every screen is the same as on `main` except at the right end of its header row. On the pipeline, the summary figures' soft shadow reaches 1px outside that row (below).

## How it was checked

`screens.mjs`, in this folder, captured 13 screens on `main` and on this branch, then compared each pair pixel by pixel in Chrome. Run from the repo root:

```
node docs/changes/dark-mode/screens.mjs capture main-final     # on main
node docs/changes/dark-mode/screens.mjs capture branch-light   # on dark-mode
node docs/changes/dark-mode/screens.mjs compare main-final branch-light
```

- **The screens:** the five sections, Northwind Ltd, Grace Liu and Annual contract, a missing deal (`/deals/999999`), the not-found page, the Add deal form showing its errors, the delete dialog for Northwind Ltd, and the pipeline again at 1280px. They're 1440 × 900 (the pipeline again at 1280 × 800), captured as full pages.
- **The same data and time every run:** each capture reads a copy of one frozen database, seeded once. The API's clock and the browser's are both stopped at the moment it was seeded (1 December 2026, 10:00), so the dates, the greeting and the dashboard's figures can't change between captures, whatever day they run.
- **Steady drawing:** each capture waits for the data, the fonts and two frames. Chrome runs without the GPU. With the GPU, two captures of the same code differed by 1 to 5 colour levels on a few anti-aliased edges (the checkboxes' and legend swatches' rounded corners, and the funnel's edges).
- **The allowed area:** the header row's height, from the left edge of the header's right-hand content (in either capture) to the right edge of the page. On record pages and the two not-found pages, which have nothing on the right, it's the toggle's box.

## Is the comparison steady?

Three captures of `main` matched each other exactly, with no area allowed (phase 1).

Over the session, Chrome on this Mac drew the form's native controls in one of two ways: the `<select>` arrows and the date field's calendar icon sat 2px apart. It switched between the two a few times with no code change, and `main` with all of this branch's changes stashed did the same. The cause wasn't found. Chrome hadn't updated (158.0.8127.37, macOS 15.7.3). So each comparison below uses a `main` capture taken in the same state, back to back with the branch. The final `main` capture also matches phase 1's first capture exactly.

## Phase 2: every colour a token, before dark mode or the toggle

All 13 screens matched `main` exactly, with no area allowed: 0 pixels differed. Phase 2 moved about 40 typed-in colours into tokens and `color-mix()`, set `color-scheme: light`, and moved text on bright fills to `--midnight` and floating surfaces to `--raised`. None of that changed light mode.

## Phase 5: the finished branch, with the toggle

| Screen | Size | Pixels that differ outside the allowed area | Inside it |
|---|---|---|---|
| Dashboard | 1440 × 1783 | 0 | 1,562 |
| Organizations | 1440 × 1150 | 0 | 4,450 |
| Contacts | 1440 × 2030 | 0 | 4,168 |
| Deals | 1440 × 2910 | 0 | 3,975 |
| Pipeline | 1440 × 900 | 279, the summary figures' shadow | 16,848 |
| Northwind Ltd | 1440 × 900 | 0 | 119 |
| Grace Liu | 1440 × 900 | 0 | 119 |
| Annual contract | 1440 × 900 | 0 | 119 |
| Missing deal | 1440 × 900 | 0 | 119 |
| Page not found | 1440 × 900 | 0 | 119 |
| Add deal form with errors | 1440 × 2910 | 0 | 0 (the side panel covers the header's right end) |
| Delete dialog | 1440 × 1150 | 0 | 4,432 |
| Pipeline at 1280px | 1280 × 800 | 279, the summary figures' shadow | 16,845 |

Inside the allowed area, the primary action and everything before it move left 48px to make room for the toggle (36px wide, 12px apart). On the dashboard, "All amounts in US dollars" sits centred beside the toggle. On record and not-found pages, the toggle is the only change: their headings and everything below them stay where they were.

**The pipeline's 279 pixels.** The three summary figures move left 48px with the rest of the header's right-hand side. Their shadow (`0 1px 2px`, Midnight at 6%) reaches 1px beyond their boxes, so it shows in one column of pixels just left of the allowed area (x 847 at 1440px) and in the row just under the header (y 88). Each pixel differs by 1 to 3 colour levels out of 255. That's still the right end of the header row, moved for the toggle.

## Not covered by the screens

The screens are at rest, so hover and other passing states weren't compared pixel by pixel. They take the same colours as before through the tokens, with one deliberate change:

- **The hover band on "Deals closed by month".** Recharts draws it with a light grey outline of its own (`#ccc`), which the app never set and which would stay bright in dark mode. It's now `--field-line`: `#C5D2D6` in light mode, a shade apart from before, and `#3C5A65` in dark mode.
