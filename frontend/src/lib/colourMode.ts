// Light or dark mode (spec 3.5): one attribute on the root element, remembered in this browser.
// The inline script in index.html reads the same key, to set the mode before the page draws.

export type Mode = "light" | "dark";

export const MODE_KEY = "accountable-theme";

export function currentMode(): Mode {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Switches to `mode` and remembers it. If the browser won't store it, the switch still happens (M3). */
export function setMode(mode: Mode) {
  const root = document.documentElement;
  if (mode === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Site data is blocked: the mode lasts until the page closes.
  }
}
