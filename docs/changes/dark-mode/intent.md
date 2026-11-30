# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

The toggle is an icon button at the right of each page's header row, beside the page's primary action (such as "Add deal"). Every page carries it, including record pages and "Page not found".

## Constraints

- Light mode stays the default, and the app remembers the choice.
- The choice is remembered in the browser, not in the database. Another browser, or cleared site data, starts in light mode.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. Screenshots of every section in light mode, taken on main and on this branch, match pixel for pixel apart from the right end of the header row, where the toggle sits. This is a one-off comparison for this change, and its result is recorded in docs/changes/dark-mode/.
