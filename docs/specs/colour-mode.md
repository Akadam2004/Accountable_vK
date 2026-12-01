# Spec: Light and dark mode

Part of the spec for Accountable. Read `docs/spec.md` first: it has the summary of the whole product, the rules for IDs and the index of the area files.

Related: `users.md` (the user menu that holds the theme, U9), `design.md` (every colour token's light and dark value, 4.2, the darker text shades, C2, and the user menu's look, 4.5).

## Decisions

- **C14. Dark mode changes the surfaces and keeps the fills.** The brand sets the dark surfaces (a `#04232E` page, black panels and cards, Sea Mist ink) and says to lighten the text shades on dark backgrounds. So in dark mode the surfaces, ink, lines, text shades and tints change, and the full brand colours used as fills stay as they are, with the same text on them: each fill keeps its contrast with its own text, and all of them stand out on black. Won is the exception. Midnight is nearly invisible on black (1.7:1), so in dark mode Won is Sea Mist with Midnight text, since Sea Mist is the brand's ink on dark backgrounds as Midnight is on light ones.
- **C15. The mode is remembered in the browser.** It's a preference for one screen, not business data, so it's kept in the browser's local storage rather than the database. That needs no API, and the page can set the mode before it first draws, so dark mode never flashes light on a reload. It belongs to the browser, not to the person signed in. Another browser, or cleared site data, starts on System (M5).
- **C16. What floats over a panel is lifted in dark mode.** Panels are black in dark mode, and a shadow doesn't show on black, so a tooltip over a chart, or a dialog over the dimmed page, would have no visible edge. So dialogs, the form side panel, tooltips, menus and popovers sit on `--raised`, which is white in light mode, like the panels, and a little lighter than black in dark mode.

## 2.7 Light and dark mode

- **M1** The theme is chosen under "Theme" in the user menu (U9): Light, Dark or System. A choice applies at once, with no reload. System, the default, follows the device's own setting (M5).
- **M2** Every section and the sign-in screen follow the mode, and so does everything over them: charts and their tooltips, dialogs, the form side panel, the search results, menus, popovers and toasts.
- **M3** The choice is remembered in this browser (C15), so a reload, or a new tab, opens in the same mode with no flash of the other one. If the browser won't store it, the choice still works until the page is closed, with nothing in the console (N7).
- **M4** Only colours change between the modes. The layout, sizes, words and behaviour are the same, and dark mode meets the same contrast rules as light mode (C2, 4.2).
- **M5** On System, Accountable follows the device's own light or dark setting, and changes with it while the page is open. A browser where nobody has chosen a theme is on System. A Light or Dark choice made before System existed is kept.

## 3.5 Colour mode

The mode is one attribute on the page's root element: `data-theme="dark"` in dark mode, and none in light mode. `frontend/src/styles/tokens.css` defines every colour token in 4.2 twice, the light values on `:root` and the dark values under `:root[data-theme="dark"]`. Nothing else in the code names a colour. Components, stage colours, charts and the logo all use the tokens, and the translucent colours (hovers, the pipeline's drop ring and drag placeholder, the toast buttons and the chart hover band) are mixed from them with CSS `color-mix()`. So switching mode changes one attribute, and every screen follows it.

The choice is kept in local storage under `accountable-theme`, as `light`, `dark` or `system`. A short script, `frontend/public/theme.js`, loaded as a plain script at the top of `frontend/index.html`'s head, reads it and sets the attribute before the page draws (M3), asking the device's setting (the `prefers-color-scheme` media query) for `system`, and the user menu sets both. It's a file rather than inline so that the built app's content security policy needs no exception for it (3.7). On System, the page listens for the device's setting to change and follows it. Beside it, one style rule gives the dark page the browser's dark colour scheme, so the first frame is dark even before the app's stylesheets arrive. No value, any other value, or storage that can't be read or written, means System.
