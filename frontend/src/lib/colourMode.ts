// The theme (spec 3.5): one attribute on the root element, and the choice remembered in this
// browser. `public/theme.js` reads the same key the same way, to set the mode before the page
// draws, so the two must agree.

export type Choice = "light" | "dark" | "system";

export const MODE_KEY = "accountable-theme";

const DEVICE_DARK = "(prefers-color-scheme: dark)";

const CHOICES: Choice[] = ["light", "dark", "system"];

// When the browser won't store the choice, it lasts in memory until the page closes (M3).
let unstored: Choice | null = null;
const listeners = new Set<() => void>();

/** Light, Dark or System. No choice, or any other value, means System (M5, 3.5). */
export function currentChoice(): Choice {
  let stored: string | null;
  try {
    stored = localStorage.getItem(MODE_KEY);
  } catch {
    return unstored ?? "system";
  }
  return CHOICES.find((choice) => choice === stored) ?? "system";
}

const deviceIsDark = () => window.matchMedia(DEVICE_DARK).matches;

/** Sets the page's mode from a choice, asking the device on System. */
function apply(choice: Choice) {
  const dark = choice === "dark" || (choice === "system" && deviceIsDark());
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

/** Applies `choice` at once and remembers it. If the browser won't store it, it still applies. */
export function choose(choice: Choice) {
  try {
    localStorage.setItem(MODE_KEY, choice);
  } catch {
    unstored = choice;
  }
  apply(choice);
  listeners.forEach((listener) => listener());
}

/** For `useSyncExternalStore`: tells `listener` when the choice changes. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** On System, follows the device's setting as it changes while the page is open (M5). */
export function followDevice(): () => void {
  const query = window.matchMedia(DEVICE_DARK);
  const follow = () => {
    if (currentChoice() === "system") apply("system");
  };
  query.addEventListener("change", follow);
  return () => query.removeEventListener("change", follow);
}
