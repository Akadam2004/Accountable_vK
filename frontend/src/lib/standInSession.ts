// The stand-in session for `npm run dev`, the end-to-end tests and ui-check (spec C18, U8):
// signs in as the sample data's Alex Morgan with no password and no internet connection.
// Only `session.ts` uses it, behind `import.meta.env.DEV`, so the built app leaves it out.

import type { SessionStore } from "./session";

/** Where the token is kept, so a reload or a new tab stays signed in. */
export const STAND_IN_KEY = "accountable-stand-in";

function read(): string | null {
  try {
    return localStorage.getItem(STAND_IN_KEY);
  } catch {
    return null;
  }
}

function write(token: string | null) {
  try {
    if (token) localStorage.setItem(STAND_IN_KEY, token);
    else localStorage.removeItem(STAND_IN_KEY);
  } catch {
    // Storage is blocked: the session lasts until the page closes.
  }
}

export function standInSession(): SessionStore {
  return {
    standIn: true,
    restore: async () => read(),
    watch(onChange) {
      // Another tab signed in or out.
      window.addEventListener("storage", (event) => {
        if (event.key !== STAND_IN_KEY && event.key !== null) return;
        const token = read();
        onChange(token ? { kind: "renewed", token } : { kind: "signed-out" });
      });
    },
    async signIn() {
      let response: Response;
      try {
        response = await fetch("/api/_stand-in/sign-in", { method: "POST" });
      } catch {
        throw new Error("Couldn't reach Accountable. Check it's still running, then try again.");
      }
      if (!response.ok) throw new Error("Couldn't sign in. Try again.");
      const { access_token: token } = (await response.json()) as { access_token: string };
      write(token);
      return token;
    },
    async signOut() {
      write(null);
    },
  };
}
