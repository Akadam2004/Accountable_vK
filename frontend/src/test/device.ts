// jsdom has no `matchMedia`. This stands in for it, with the device's light or dark setting
// (`prefers-color-scheme`) as a test sets it: light unless a test makes it dark.

type Listener = (event: { matches: boolean }) => void;

const DARK = "(prefers-color-scheme: dark)";
let dark = false;
const listeners = new Map<string, Set<Listener>>();

const matches = (query: string) => query === DARK && dark;

function matchMedia(query: string): MediaQueryList {
  const own = listeners.get(query) ?? new Set<Listener>();
  listeners.set(query, own);
  return {
    media: query,
    get matches() {
      return matches(query);
    },
    onchange: null,
    addEventListener: (_type: string, listener: Listener) => own.add(listener),
    removeEventListener: (_type: string, listener: Listener) => own.delete(listener),
    addListener: (listener: Listener) => own.add(listener),
    removeListener: (listener: Listener) => own.delete(listener),
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;
}

/** Sets the device to dark or light, telling every page that listens, as a browser does. */
export function setDeviceDark(value: boolean) {
  dark = value;
  for (const [query, own] of listeners) {
    own.forEach((listener) => listener({ matches: matches(query) }));
  }
}

export function installDevice() {
  window.matchMedia = matchMedia;
}

/** Back to a light device with nothing listening, after each test. */
export function resetDevice() {
  dark = false;
  listeners.clear();
}
