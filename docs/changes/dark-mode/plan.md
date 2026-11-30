# Plan: dark mode

This builds `docs/changes/dark-mode/intent.md` as `docs/spec.md` now describes it: decisions C14 to C16, requirements M1 to M5, the colour mode (3.5), the token table (4.2) and the mode toggle (4.4, 4.5).

The mode is one attribute on the page and a second set of values for the CSS tokens, so it needs no new dependency. The light-mode comparison uses the Playwright that's already installed, and the backend, API and database don't change.

## Files that change

### New

| File | What it holds |
|---|---|
| `frontend/src/lib/colourMode.ts` | The current mode, read from the root element's `data-theme`, and `setMode`, which sets or removes the attribute and saves the choice under `accountable-theme`. If storage fails, the mode still changes and nothing is logged (M3). |
| `frontend/src/lib/colourMode.test.ts` | Its unit tests |
| `frontend/src/ui/ModeToggle.tsx` | The toggle (4.5): a Lucide Moon or Sun, named "Switch to dark mode" or "Switch to light mode", with the name as its tooltip. It reads the mode when it mounts, and calls `setMode` when pressed. |
| `frontend/src/ui/ModeToggle.test.tsx` | Its unit tests |
| `frontend/src/styles/tokens.test.ts` | Reads `tokens.css` from disk and checks: <br>• each mode's values against spec 4.2 <br>• the contrast pairs <br>• that no source file outside `tokens.css` names a colour |
| `e2e/colour-mode.spec.ts` | The end-to-end tests for the mode |
| `docs/changes/dark-mode/screens.mjs` | A one-off Playwright script, kept with the change as a record (like the mockups) and not part of the app. It captures a list of screens in a given mode, with a frozen database and clock, then compares two captures pixel by pixel. |
| `docs/changes/dark-mode/light-mode-check.md` | The comparison's result (success criterion 4) |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | The screenshots for success criterion 3, at 1440px wide |

### Changed

**Page setup and styles**

- **`frontend/index.html`:** a short inline script in the `<head>`. It reads `accountable-theme` and sets `data-theme="dark"` before anything draws, and if storage can't be read it does nothing. Next to it goes one style rule giving `[data-theme="dark"]` `color-scheme: dark`. That keeps the first frame dark under Vite's dev server, which only adds the stylesheets once the app's script runs.
- **`frontend/src/styles/tokens.css`:** every token in spec 4.2.
  - The light values on `:root` are today's values, and the new tokens take the colours that are now typed directly into the code.
  - The dark values go under `:root[data-theme="dark"]`.
  - `color-scheme` is set for each mode, so scrollbars, the date picker and `<select>` menus follow too.
  - The unused `--sea-mist` goes.
- **`frontend/src/ui/ui.css`:** the typed-in colours become tokens, and the see-through ones are mixed from tokens with `color-mix()`.
  - Text on bright fills uses `--midnight`: the primary button and the checkbox tick, which use `--ink` today and would be unreadable in dark mode.
  - The destructive button and the error toast use `--raspberry-strong` with `--on-strong`. The error toast sets its own text colour, because `--on-inverse` turns Midnight in dark mode.
  - Dialogs, the side panel, tooltips and popovers use `--raised`, and toasts use `--inverse` and `--on-inverse`.
  - Fields use `--field-line`, the form's error box uses `--raspberry-tint`, the backdrop uses `--overlay`, and hovers use `--hover`.
  - The toggle gets a 36px size. Its hover fill is `--panel`, because the icon buttons' hover fill, `--page`, wouldn't show on the page background.
- **`frontend/src/app/app.css`:**
  - The sidebar's hover becomes `--panel` at 60%.
  - The not-found page gets a header row whose height stays the heading's height, so nothing below it moves.
- **`frontend/src/features/pipeline/pipeline.css`:** the see-through colours (the drop ring, the column "+" hover, the drag placeholder and the card hover shadow) and the closed rows' hover become tokens or mixes of them. "Add deal" and the toggle sit in one group, 12px apart.
- **`frontend/src/features/dashboard/dashboard.css`:** chart colours by class where Recharts accepts one. The header's right-hand side becomes a group, holding "All amounts in US dollars" and the toggle.

**Components and colour data**

- **`frontend/src/lib/stages.ts`:** `STAGE_COLOURS` and `STATUS_COLOURS` become `var(--…)` references. Won uses `--won` and `--on-won`, and the Negotiation pill and Lead badge use `--cerulean-strong`. The badges, the pipeline, the funnel, the pipeline strip and the timeline take their colours from here, so they follow the mode with no changes of their own.
- **`frontend/src/features/dashboard/RunningTotalChart.tsx` and `ClosedDealsChart.tsx`:** the colour constants are replaced by tokens.
  - The ring around the dots uses `--panel` instead of white.
  - The hover band uses `--ink` at 5%.
- **`frontend/src/ui/Logo.tsx`:** `--sea-green` and `--midnight`, the same in both modes.
- **Where the toggle goes:**
  - `frontend/src/ui/PageHeader.tsx`: after the actions, so the three list pages get it.
  - `frontend/src/ui/RecordHeader.tsx`: at the right end of the title row, and in `RecordProblem`'s header row.
  - `frontend/src/app/NotFoundPage.tsx`: in its new header row.
  - `frontend/src/features/dashboard/DashboardPage.tsx`: in the header's right-hand group.
  - `frontend/src/features/pipeline/PipelinePage.tsx`: after "Add deal".
- **`frontend/src/test/setup.ts`:** after each test, removes `data-theme` and clears storage, so the mode doesn't leak from one test into the next.

**Tests**

- `frontend/src/lib/stages.test.ts` is rewritten. The hex values and contrast checks it holds today move to `tokens.test.ts`, because the stage colours become token references.
- `frontend/src/app/App.test.tsx` gets a test that every route shows the toggle.
- `e2e/accessibility.spec.ts` runs every case in both modes.
- `e2e/pipeline.spec.ts` checks the header too in its 1280px test.
- Other unit tests change only if the extra header button breaks a query, and then the query is fixed by name.

**Docs**

- `docs/spec.md` 4.2 gets two shadows that its table leaves out: the card hover and the side panel's edge, as `--shadow-hover` and `--shadow-side`. It also gets anything else the build changes.
- `docs/TECH_STACK.md`: under "Accessible colours", dark mode uses lighter text shades.
- `docs/STATUS.md`.

**Not changed:**

- `base.css` and `activities.css`, which already use only tokens.
- `Funnel.tsx`, `PipelineStrip.tsx`, `StageBadge.tsx`, `StatusBadge.tsx`, `DealCard.tsx`, `Column.tsx` and `TimelineEntry.tsx`, which take their colours from `stages.ts` or tokens.
- The backend.

## Order of work

### Phase 1: the light-mode baseline

No app code changes in this phase.

1. Write `docs/changes/dark-mode/screens.mjs`. It starts the API and the web app on ports 8001 and 5174, as the end-to-end tests do, with the API pointed at a frozen copy of a freshly seeded database in `tmp/dark-mode/`. It runs Chrome at 1440 × 900 with a fixed clock, and waits for fonts and chart animations to finish before each capture.
2. It captures these screens:
   - the five sections
   - one organization, one contact and one deal page
   - a missing deal and the not-found page
   - the Add deal form showing its errors
   - the delete dialog
   - the pipeline again at 1280px
3. The comparison runs in a Chrome page, drawing both PNGs on a canvas, so it needs no image library. For each screen it counts the pixels that differ outside an allowed area and saves an image with the differences marked. The allowed area is the right end of the header row: from the left edge of the header's right-hand content on `main` to the right edge, as tall as the header row. On record pages, where there's no right-hand content, it's the toggle's box.
4. Switch to `main`, capture twice and compare the two captures. Keep the first in `tmp/dark-mode/main/`.

**Done when** two captures of `main` match pixel for pixel. That proves the comparison is steady enough to trust.

### Phase 2: every colour a token, light mode unchanged

1. Add the new tokens to `tokens.css` with their light values only, plus `color-scheme: light`.
2. Replace every typed-in colour in the CSS, `stages.ts`, the two charts and the logo with a token or a `color-mix()` of tokens, as listed under Files that change.
3. Move text on bright fills to `--midnight`, the white-text fills to the `-strong` tokens, and floating surfaces to `--raised`. All of these have the same value as today in light mode.
4. Write `tokens.test.ts` (light values, the light contrast pairs and the colour scan) and rewrite `stages.test.ts`.

**Done when:**

- the comparison with `main` shows no difference on any screen, not even in the allowed area, since there's no toggle yet
- the colour scan finds nothing outside `tokens.css`
- `npm run check:quick` passes

### Phase 3: dark values and the mode switch

1. Add the dark block to `tokens.css` with the values in spec 4.2, plus `color-scheme: dark`.
2. Write `colourMode.ts` and its tests, the inline script and style rule in `index.html`, and the reset in `test/setup.ts`.
3. Add the dark values and dark contrast checks to `tokens.test.ts`. That's every text token on every dark surface, as 4.2 states, plus the pill pairs and the 3:1 checks for the focus ring and chart lines.
4. Set `data-theme="dark"` by hand and go through every screen at 1440px and 1280px:
   - with a form, a dialog, a tooltip, a toast and a `<select>` open
   - while dragging a pipeline card
   - with the activity form open

   Anything still light is a colour that was missed. Fix it in the tokens, not with an override.

**Done when** every screen is fully dark with the attribute set, the light comparison still shows no difference, and `npm run check:quick` passes.

### Phase 4: the toggle

1. Write `ModeToggle` and its tests.
2. Place it in each header as listed above, with its CSS.
3. Extend `App.test.tsx`, then write `e2e/colour-mode.spec.ts`.
4. Run `e2e/accessibility.spec.ts` in both modes and add the header check to the pipeline's 1280px test.
5. Fix any existing unit test that the extra button breaks.

**Done when** `npm run check` passes.

### Phase 5: proof and records

1. Compare light mode with the `main` capture from phase 1. Record each screen's result, and where any difference falls, in `light-mode-check.md`.
2. Save the four screenshots for success criterion 3.
3. Go through the app in Chrome in both modes with the console open.
4. Update `docs/spec.md` with anything the build changed, then `docs/TECH_STACK.md` and `docs/STATUS.md`.
5. Run `npm run check` a final time.

**Done when** every success criterion in the intent is met, with its proof below.

## Risks

1. **Light mode drifts during the token work.** About 40 colours move into tokens, and one wrong mix or one swapped token changes light mode, which success criterion 4 forbids.
   - Phase 2 is a pure refactor, checked against `main` with zero difference allowed before any dark value or the toggle exists. That way every later difference has one cause.
   - The `color-mix()` values match today's `rgba()` exactly (the same RGB at the same alpha), and the comparison would catch any rounding.
2. **The comparison is noisy.** Seeded dates, the greeting, today's date in the sidebar, chart animations and font loading could all differ between two captures.
   - Both captures read the same frozen database file, with a fixed browser clock, run on the same day.
   - Each capture waits for `document.fonts.ready` and the end of the chart animations.
   - Phase 1 proves the setup is steady before anything depends on it.
3. **Recharts and `var()`.** Chart colours given as `var(--token)` work only if they reach the SVG as attributes or styles that the browser resolves, and a gradient's stops need the same.
   - Where Recharts takes a `className`, the colour goes in CSS, where `var()` always works.
   - An end-to-end test reads the computed colours of the line, the gridlines and the bars in dark mode.
   - Because CSS does the switching, the charts don't redraw or replay their animation when the mode changes.
4. **A flash of the other mode on reload.** `npm run dev` serves the app through Vite, which adds the stylesheets only once the app's script runs, so the first frame has no CSS at all.
   - The inline script sets the attribute before that frame, and its `color-scheme` rule makes the browser's own background dark instead of white.
   - An end-to-end test holds back the app's script and checks the page during that gap.
5. **The toggle missing from a page.** There are six kinds of header: list, record, record problem, not found, dashboard and pipeline. A page added later could leave it out. Two tests visit every route and expect the toggle: one in `App.test.tsx` and one end to end.
6. **No room at 1280px.** The pipeline header holds the title, three summary figures, "Add deal" and now the toggle. The 1280px end-to-end test checks the header fits with no sideways scroll. If it doesn't fit, the gap between the title and the summary shrinks before anything else does.
7. **Storage that throws.** With site data blocked, Chrome throws on any use of `localStorage`. Both the inline script and `setMode` catch this. An end-to-end test runs with storage that throws and expects the toggle to work and the console to stay clean.
8. **Native controls stay light.** Without `color-scheme`, the date picker, `<select>` menus and scrollbars would stay light in dark mode. `tokens.css` sets it for each mode. In light mode it renders the same as today's default, which the comparison confirms.
9. **Contrast that axe can't measure.** Axe checks HTML text but not SVG text on the funnel's bands, chart lines, the focus ring or the pill pairs. `tokens.test.ts` checks each of those pairs from the token values, in both modes.
10. **Dark mode looks flat.** Black panels on `#04232E` differ by only 1.29:1, and Lost stays a bright grey. This is judged from the phase 3 walk-through and the screenshots. Any colour that changes is changed in `tokens.css` and spec 4.2 together.

**Decided against:**

- **Rendering the toggle once in the app shell.** The header rows line up their right-hand side differently: centred on list pages and the pipeline, at the bottom on the dashboard, and after a back link on record pages. So no single fixed position sits in all of them, and the toggle would come before the page's title in keyboard order.
- **Saving the mode in the database or following the device setting.** C15 and M5 rule these out.
- **A theming library or a React context.** One attribute and CSS do the switching. Only one toggle is mounted at a time, and it reads the attribute when it mounts.
- **Reading token values in JavaScript for the charts.** Charts would have to redraw on every switch, and the colours would live in two places.
- **A permanent visual regression test.** The intent chose a one-off comparison. Screenshots taken on a Mac don't match CI's Ubuntu.

## Proof

### Success criteria

| Criterion | Proved by |
|---|---|
| 1. `npm run check` passes | Run at the end of phases 4 and 5 |
| 2. The toggle works and is remembered after a reload | `e2e/colour-mode.spec.ts`, "the toggle switches the mode and a reload keeps it" |
| 3. Dashboard and pipeline screenshots in both modes | `screens.mjs` in phase 5, saved in `docs/changes/dark-mode/` |
| 4. Light mode matches `main` apart from the header row's right end | `screens.mjs` comparison in phases 2 and 5, recorded in `light-mode-check.md` |

### Spec items

| Item | Proved by |
|---|---|
| C14, 4.2 (dark values, fills kept, Won in Sea Mist) | `tokens.test.ts`, `stages.test.ts`, "charts, dialogs and toasts follow the mode" |
| C15, M3, 3.5 (local storage, no flash, storage failing) | `colourMode.test.ts`, "a reload keeps it", "no flash", "storage that throws" |
| C16 (`--raised`) | `tokens.test.ts`, "charts, dialogs and toasts follow the mode" |
| M1, 4.5 (the toggle, its names, focus stays) | `ModeToggle.test.tsx`, "the toggle switches the mode…" |
| M2 (every section and what's over it) | "every page has the toggle", "charts, dialogs and toasts follow", the phase 3 walk-through |
| M4, C2 (only colours change, same contrast rules) | `tokens.test.ts` contrast, `accessibility.spec.ts` in both modes, criterion 4 |
| M5 (the device setting is ignored) | "the device's dark setting is ignored" |
| 4.4 (the toggle on every page, including not found) | `App.test.tsx`, "every page has the toggle in its header", the 1280px pipeline test |
| 3.5 (nothing else names a colour) | `tokens.test.ts` colour scan |

### Unit tests (Vitest)

**`frontend/src/styles/tokens.test.ts`**

- Every light value matches spec 4.2's light column, so the tokens behind light mode are today's colours.
- Every dark value matches spec 4.2's dark column, and every token has a value in both modes.
- In light mode, the text pairs in use pass 4.5:1: each text token on `--page`, `--panel`, `--raised` and `--hover`, `--ink` and `--ink-muted` on `--strip`, `--raspberry-text` on `--raspberry-tint`, and `--ink` on the four tints.
- In dark mode, every text token passes 4.5:1 on every surface 4.2 names.
- In both modes, each pill's text passes 4.5:1 on its pill (all six stages and the three statuses), and `--on-strong` does too on both `-strong` fills.
- In both modes, the focus ring and the text shades used for chart lines pass 3:1 on `--panel` and `--page`.
- Each mode sets `color-scheme`.
- No file in `frontend/src` (apart from `tokens.css` and the tests) or in `frontend/index.html` contains a colour: no hex, `rgb()`, `hsl()`, or `white` or `black` as a value.

**`frontend/src/lib/stages.test.ts`** keeps its tests of stage order and probabilities, plus:

- Every stage and status colour is a token that `tokens.css` defines.
- Raspberry is in no stage colour.
- Won uses `--won` and `--on-won`.
- The Negotiation pill and the Lead badge use `--cerulean-strong`.

**`frontend/src/lib/colourMode.test.ts`**

- With no attribute the mode is light, and with `data-theme="dark"` it's dark.
- `setMode("dark")` sets the attribute and saves `dark`. `setMode("light")` removes the attribute and saves `light`.
- With storage that throws, `setMode` still changes the attribute and doesn't throw.

**`frontend/src/ui/ModeToggle.test.tsx`**

- In light mode it shows "Switch to dark mode". Pressing it turns on dark mode, saves `dark`, renames the button "Switch to light mode" and keeps focus on it.
- Pressing it again goes back to light.
- It starts as "Switch to light mode" when the page is already dark.
- It works from the keyboard with Enter and with Space.

**`frontend/src/app/App.test.tsx`**

- The dashboard, the three lists, the pipeline, a record of each kind, a missing record and an unknown address each show one "Switch to dark mode" button in their header.

### End-to-end tests (Playwright, in Chrome)

**`e2e/colour-mode.spec.ts`**

- **The toggle switches the mode and a reload keeps it** (success criterion 2):
  - The app opens in light mode, with the page background `#F0F4F5`.
  - Pressing "Switch to dark mode" makes it `#04232E` at once. The button is renamed "Switch to light mode" and keeps focus.
  - After a reload it's still dark, and after switching back and reloading it's light.
- **The mode carries across pages and tabs:** after switching to dark, moving to another section through the sidebar and opening a new tab in the same browser both stay dark.
- **No flash on reload:** with dark saved, the app's script is held back. While it's held, the page already has `data-theme="dark"` and a dark `color-scheme`, and `#root` is still empty.
- **Every page has the toggle in its header:**
  - Checked on the dashboard, the three lists, the pipeline, a record of each kind, a missing deal and an unknown address.
  - On each, the toggle sits inside the header row, to the right of everything else in it.
- **Charts, dialogs and toasts follow the mode.** In dark mode:
  - the running-total line has the dark `--sea-green-text`
  - the gridlines have the dark `--line`
  - a chart tooltip, the Add deal side panel and the delete dialog have `--raised`
  - the Won pill is Sea Mist with Midnight text
  - the Mark done toast is Sea Mist
  - the page's `color-scheme` is dark
- **Storage that throws:** with `localStorage` throwing, the toggle still switches the mode and the console stays clean. The shared fixture fails any test with console errors.
- **The device's dark setting is ignored:** with Chrome set to prefer dark, the app still opens in light mode.

**`e2e/accessibility.spec.ts`**

- Every existing case also runs in dark mode: the five sections, the three record pages, the form with errors, the delete dialog and the activity form. Axe's WCAG 2 AA rules, including colour contrast, must find nothing.

**`e2e/pipeline.spec.ts`**

- The 1280px test also checks that the header, including the toggle, fits in the window.

**All the other end-to-end tests** run unchanged, in light mode, which is the default.
