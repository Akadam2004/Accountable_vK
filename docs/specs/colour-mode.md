# Spec: Light and dark mode

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `design.md` (every colour token's light and dark value, 4.2, the darker text shades, C2, and the mode toggle, 4.5).

## Decisions

- **C14. Dark mode changes the surfaces and keeps the fills.** The brand sets the dark surfaces (a `#04232E` page, black panels and cards, Sea Mist ink) and says to lighten the text shades on dark backgrounds. So in dark mode the surfaces, ink, lines, text shades and tints change, and the full brand colours used as fills stay as they are, with the same text on them: each fill keeps its contrast with its own text, and all of them stand out on black. Won is the exception. Midnight is nearly invisible on black (1.7:1), so in dark mode Won is Sea Mist with Midnight text, since Sea Mist is the brand's ink on dark backgrounds as Midnight is on light ones.
- **C15. The mode is remembered in the browser.** It's a preference for one screen, not business data, so it's kept in the browser's local storage rather than the database. That needs no API, and the page can set the mode before it first draws, so dark mode never flashes light on a reload. Another browser, or cleared site data, starts in light mode.
- **C16. What floats over a panel is lifted in dark mode.** Panels are black in dark mode, and a shadow doesn't show on black, so a tooltip over a chart, or a dialog over the dimmed page, would have no visible edge. So dialogs, the form side panel, tooltips, menus and popovers sit on `--raised`, which is white in light mode, like the panels, and a little lighter than black in dark mode.

## 2.7 Light and dark mode

- **M1** Light mode is the default. The mode toggle at the far right of every page's header row (4.5) switches between light and dark at once, with no reload, and keyboard focus stays on the toggle.
- **M2** Every section follows the mode, and so does everything over it: charts and their tooltips, dialogs, the form side panel, menus, popovers and toasts.
- **M3** The choice is remembered in this browser (C15), so a reload, or a new tab, opens in the same mode with no flash of the other one. If the browser won't store it, the toggle still works until the page is closed, with nothing in the console (N7).
- **M4** Only colours change between the modes. The layout, sizes, words and behaviour are the same, and dark mode meets the same contrast rules as light mode (C2, 4.2).
- **M5** Accountable ignores the device's own light or dark setting, and starts in light mode until the toggle is used.

## 3.5 Colour mode

The mode is one attribute on the page's root element: `data-theme="dark"` in dark mode, and none in light mode. `frontend/src/styles/tokens.css` defines every colour token in 4.2 twice, the light values on `:root` and the dark values under `:root[data-theme="dark"]`. Nothing else in the code names a colour. Components, stage colours, charts and the logo all use the tokens, and the translucent colours (hovers, the pipeline's drop ring and drag placeholder, the toast buttons and the chart hover band) are mixed from them with CSS `color-mix()`. So switching mode changes one attribute, and every screen follows it.

The choice is kept in local storage under `accountable-theme`, as `light` or `dark`. A short inline script at the top of `frontend/index.html` reads it and sets the attribute before the page draws (M3), and the toggle sets both. Beside it, one style rule gives the dark page the browser's dark colour scheme, so the first frame is dark even before the app's stylesheets arrive. Any other value, or storage that can't be read or written, means light mode.
