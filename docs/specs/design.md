# Spec: Design

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

This file holds the look of every screen. Each screen's own design (4.6) is in its area file.

Related: `colour-mode.md` (the decisions behind dark mode, C14 to C16, and how the mode is applied, 3.5), `users.md` (the sign-in screen and what the user menu does, U9), `search.md` (what the search in the top bar does).

## Decisions

- **C1. The fonts are bundled.** The brand fonts come from Google Fonts, but Accountable works offline (N3). So they ship with the app through the `@fontsource` packages (Instrument Sans, Instrument Serif and JetBrains Mono), and nothing is fetched at runtime.
- **C2. Text uses darker shades of the brand colours.** Several brand colours fail WCAG AA contrast. White text on Cerulean is 3.96:1 and on Raspberry 3.62:1, below the 4.5:1 that normal text needs, and Sea Green (1.89:1) and Marigold on white fail the 3:1 that thin chart lines and icons need. So the full brand colours are kept for fills (bars, areas, badges and card accents), and text, thin lines and icons use the darker text shades in 4.2. Badges and buttons with white text use the same darker shades, as `--cerulean-strong` and `--raspberry-strong`, for their fill, because at badge and button sizes white text needs 4.5:1 too (large text means 18.66px bold or 24px). Dark mode meets the same rules, with its own text shades (C14).
- **C3. Six stages share five brand colours.** The brand gives five colours in a fixed order, the pipeline has six stages, and Raspberry means "alert". So the open stages take the brand order (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean), Won is Midnight (Sea Mist in dark mode, C14), Lost is a neutral grey, and Raspberry is kept only for late, overdue and delete.
- **C13. Colour never identifies a stage on its own.** Coral and Marigold are hard to tell apart, and those two stages sit side by side; the lighter brand colours are faint on white. So every mark in a stage colour also carries the stage's name, as a label, a pill or a key beside it.

## 4. Design

The design is option B in `docs/mockups/` (`option-b-dashboard.html` and `option-b-pipeline.html`, with a screenshot of each). Options A and C are kept there for reference. Where section 4 (this file, and the screens in 4.6 in the area files) and the mockup differ, section 4 wins.

### 4.1 Principles

Calm and quick to read. White panels on a pale page with Midnight ink, or in dark mode black panels on a dark teal page with Sea Mist ink, and colour used for meaning (stages, late, money won), not decoration. Numbers line up and are easy to compare. Every screen answers one question first: the dashboard "how are sales going", a table "where is it", a record "what's happening with it", the pipeline "what's moving".

### 4.2 Colour tokens

Every colour is a token with a value for each mode (3.5). The full brand colours used as fills keep their value in dark mode; the surfaces, ink, lines, text shades and tints change (C14).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background, sidebar |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, tables, fields |
| `--raised` | `#FFFFFF` | `#0B2A35` | Dialogs, the form side panel, tooltips, menus and popovers (C16) |
| `--strip` | `#E6ECEE` | `#0A3341` | Pipeline columns, avatar circles |
| `--hover` | `#F7FAFA` | `#0B1D23` | Hovered table rows, closed-deal rows and secondary buttons, and the highlighted row in menus and search results |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Text, headings |
| `--ink-muted` | `#4F6E79` | `#8FA8B0` | Secondary text, column headings, axis labels |
| `--line` | `#E1E8EA` | `#1C3640` | Table row dividers and chart gridlines only (panels have no outline) |
| `--field-line` | `#C5D2D6` | `#3C5A65` | Field outlines |
| `--midnight` | `#073B4C` | `#073B4C` | Text on the bright fills (Sea Green, Marigold, Coral, Lost, and Won in dark mode), and the logo's mark |
| `--on-strong` | `#FFFFFF` | `#FFFFFF` | Text on `--cerulean-strong` and `--raspberry-strong` |
| `--sea-green` | `#06D6A0` | `#06D6A0` | Primary fills: main button, New stage, won revenue, the logo's tile |
| `--sea-green-text` | `#037A5C` | `#2EE8B6` | Sea Green text, links, thin lines |
| `--marigold` | `#FFC145` | `#FFC145` | Qualified stage fills |
| `--marigold-text` | `#8A5D00` | `#FFD27A` | Marigold text and thin lines |
| `--coral` | `#F78C6B` | `#F78C6B` | Proposal stage fills |
| `--coral-text` | `#B04A2C` | `#FF9B7A` | Coral text and thin lines |
| `--cerulean` | `#118AB2` | `#118AB2` | Negotiation stage, information |
| `--cerulean-text` | `#0E7396` | `#4CC0E6` | Cerulean text, focus ring |
| `--cerulean-strong` | `#0E7396` | `#0E7396` | Fills under white text: the Negotiation pill, the Lead badge |
| `--raspberry` | `#EF476F` | `#EF476F` | Late, overdue and delete fills |
| `--raspberry-text` | `#C42A50` | `#FF7090` | Late and overdue text, form errors |
| `--raspberry-strong` | `#C42A50` | `#C42A50` | Fills under white text: the Late badge, the delete button, the error toast |
| `--raspberry-tint` | `#FBE4EA` | `#351018` | The form's error box |
| `--won` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Won stage |
| `--on-won` | `#FFFFFF` | `#073B4C` | Text on the Won pill |
| `--lost` | `#9DB0B6` | `#9DB0B6` | Lost stage |
| `--lost-text` | `#4F6E79` | `#8FA8B0` | Lost text |
| `--inverse` | `#073B4C` | `#CDD8DB` | Toasts |
| `--on-inverse` | `#FFFFFF` | `#073B4C` | Toast text |
| `--overlay` | Midnight at 28% | Black at 60% | The backdrop behind dialogs and the side panel |
| `--shadow`, `--shadow-pop`, `--shadow-lift` | Midnight at 6%, 16% and 18% | Black at 40%, 50% and 60% | Panels and cards, popovers, dragged cards and toasts |
| `--shadow-hover`, `--shadow-side` | Midnight at 10% and 14% | Black at 50% | A pipeline card under the pointer, and the form side panel's edge |
| Stage tints | New `#CDF7EC`, Qualified `#FFEFCC`, Proposal `#FDE2D9`, Negotiation `#CFE8F0` | New `#012F23`, Qualified `#382A0F`, Proposal `#361F18`, Negotiation `#041E27` (each stage colour at 22% over black) | The funnel's bands between stages |

Buttons and badges on Sea Green, Marigold, Coral and Lost use Midnight text in both modes. The Won pill is Midnight with white text in light mode, and Sea Mist with Midnight text in dark mode (C14). White text on Cerulean or Raspberry passes AA only as large text (18.66px bold or 24px), so badges and buttons with white text use the darker `--cerulean-strong` and `--raspberry-strong` as their fill, in both modes: the Negotiation pill, the Lead badge, the Late badge, the delete button and the error toast (C2). Gradients appear only as a faint fill under the revenue line. A stage colour never appears without the stage's name beside it (C13).

In dark mode every text token passes 4.5:1 on each surface it sits on (`--page`, `--panel`, `--raised`, `--strip`, `--hover`, `--raspberry-tint` and the tints); the lowest is `--raspberry-text` on `--strip`, at 5.1:1. The focus ring, and the chart lines in text shades, pass 3:1 on the same surfaces.

### 4.3 Type

Instrument Sans for everything except: JetBrains Mono for money, percentages, dates in tables and counts, with tabular figures so columns line up; and Instrument Serif for the one accent line on the dashboard ("Good morning. Here's where sales stand.").

| Style | Size / weight |
|---|---|
| Page title | 28px / 600 |
| Section title | 18px / 600 |
| Hero figure (revenue won on the dashboard) | 52px / 500, JetBrains Mono |
| Headline figure (beside the hero, pipeline column totals) | 22 to 24px / 500, JetBrains Mono |
| Summary figure (pipeline board summary) | 18px / 500, JetBrains Mono |
| Body and table text | 14px / 400 |
| Label, column heading | 12px / 600, `--ink-muted` |

Money shows with its currency as `$48,500` in full in tables, forms and the dashboard's hero figure, and as `$1.2M` or `$48.5K` on charts and the other headline figures, with the full amount in a tooltip. The dashboard says once, at the right of its header, that all amounts are in US dollars.

### 4.4 Layout

- A fixed sidebar 232px wide on the page background: the Accountable logo and wordmark, then Dashboard, Organizations, Contacts, Deals and Pipeline, each with a Lucide icon, and today's date at the bottom. The current section has a `--panel` pill (white, or black in dark mode) with `--sea-green-text` text.
- On the pipeline page the sidebar is a 72px icon rail: the logo and the five icons, each with its name as a tooltip and as its accessible label.
- The content area has 32px padding and a maximum width of 1440px, except the pipeline, which uses the full width with 24px padding.
- The dashboard sits on a 12-column grid with 16px gaps.
- A top bar runs across the top of the content area on every page, 64px high, on the page background with no line under it: the search (S1), 400px wide, on the left, and the user menu's button (U9) at the right end. It takes the place of the content area's top padding, its sides line up with the content's, and on the pipeline it spans the full width.
- Each page starts, under the top bar, with a header row: title on the left and the primary action ("Add deal") on the right. The Organizations, Contacts and Deals header rows also hold the secondary "Export" button (E1) before the primary action. Every page has it, including record pages, the pipeline and "Page not found", whose primary action is "Go to the dashboard". A record page's header row holds its title and badges, with the way back above it: its Edit and Delete sit at the top of its details panel (`records.md`), not in the header row.
- The sign-in screen has no sidebar and no top bar (4.6 in `users.md`).
- Panels have 12px rounded corners, 24px padding, no outline, and a very soft shadow (`--shadow`: `0 1px 2px` in Midnight at 6%, or black at 40% in dark mode). Spacing follows a 4px grid.
- Any other address shows "Page not found", with "Go to the dashboard" as a button at the right of its header row.

### 4.5 Components

- **Buttons:** primary is Sea Green with Midnight text; secondary is `--panel` with `--ink` text; destructive is `--raspberry-strong` with white text and only appears in delete dialogs. All are 36px high with 8px corners.
- **User menu:** at the right end of the top bar (U9). Its button is a 36px circle on `--strip` with the person's initials in `--ink`, 13px / 600, and a `--field-line` ring when hovered. The menu is a `--raised` panel (C16), 240px wide, with 8px corners and `--shadow-pop`, opening under the button and lined up with its right edge. It holds four groups, set apart by 8px of space rather than lines: the name (14px / 600) with the email under it (12px, `--ink-muted`); the "Theme" label (12px / 600, `--ink-muted`) and its three choices, each a 36px row with a Lucide icon (sun, moon or monitor) and a tick at the right of the current one; "Export all data" with Lucide's Download icon (E2); then "Sign out" with its icon. The highlighted row has `--hover`.
- **Stage badge:** a pill in the stage colour with its name, used in tables, record pages, the deals list and the pipeline column headers.
- **Status badge:** Lead in `--cerulean-strong`, Qualified in Marigold, Customer in Sea Green.
- **Late badge:** "Late" on `--raspberry-strong` with white bold text, plus the date in `--raspberry-text`.
- **Tables:** a panel, 44px rows, row dividers in `--line`, a sort arrow next to the sorted heading, numbers right-aligned in JetBrains Mono. Row actions (Edit, Delete) are icon buttons with labels for screen readers, always visible but quiet until the row is hovered or focused.
- **Search:** a field with a search icon at the top left of each table, placeholder "Search deals". The same field sits in the top bar, placeholder "Search organizations, contacts and deals", with its results under it (S1, 4.6 in `search.md`).
- **Forms:** open in a side panel 480px wide from the right, on `--raised`, so the table stays in view. Labels sit above fields; required fields are marked "Required" next to the label rather than with an asterisk. Save is the primary button; Cancel and Escape close it. Errors appear under the field in `--raspberry-text`.
- **Delete dialog:** centred, on `--raised`, title "Delete Northwind Ltd?", the plain-English consequences from 2.3, and the buttons "Cancel" and "Delete organization". Focus starts on Cancel.
- **Toasts:** bottom right, on `--inverse` (Midnight, or Sea Mist in dark mode) with `--on-inverse` text, and failures on `--raspberry-strong` with white text. They're used for "Deal saved", "Contact deleted" and for failures ("Couldn't save the move. The deal is back where it was."). A toast can carry one action, such as the Undo after Mark done (D9).
- **Tooltips:** small `--raised` panels that open on hover and on keyboard focus. A short amount, a date or a pipeline strip part that has one is a button, so it can be reached with Tab, styled to look like the text it holds.
- **Focus:** a 2px `--cerulean-text` ring with 2px offset on every focusable element.
- **Empty states:** one plain line and the add action, for example "No contacts match 'zeta'." or "No activity yet. Log a call, email or note."

### 4.6 Screens

Each screen is in its own area file: the dashboard in `dashboard.md`, the tables and record pages in `records.md`, the pipeline in `pipeline.md`, the sign-in screen in `users.md`, and the search results in `search.md`.

### 4.7 Words

Plain business English, short labels, no exclamation marks. Buttons say what they do: "Add contact", "Save deal", "Log activity", "Mark done", "Delete deal", "Sign in", "Sign out". Who added a record reads "Added by Alex Morgan, 12 Mar 2026", and who last changed it "Last changed by Jordan Blake, 28 Nov 2026", or "Added 12 Mar 2026" when no one is known. On a timeline and on the dashboard, who added an activity is just their name. When a save is refused because someone else changed the record (2.1h), the form says "Jordan Blake changed this deal after you opened it. Reload to see their changes, then make yours again.", and when someone else has deleted it, "This deal has been deleted." Dates read as "12 Mar 2026" in tables. On the dashboard, follow-up dates read "Today", "Tomorrow" or "In 3 days", and overdue ones "24 Nov, 6 days late". On a timeline they read "Follow up in 3 days", or "Follow-up due 3 days ago" when overdue. Both have the full date in a tooltip. When an activity happened reads "Today, 9:12", "Yesterday, 16:05" or "Fri 27 Nov". Money always carries its `$`. Exporting reads "Export", "Exporting", then the toast "Exported 40 contacts" or "Exported all data" (E6). An organization's empty timeline reads "No activity yet. Log a call, email or note with one of its contacts or deals."
