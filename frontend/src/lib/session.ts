// The signed-in session (spec U1, U3, U4, C18, C19): the one interface the app uses.
//
// The built app signs in with Supabase. `npm run dev`, the end-to-end tests and ui-check sign
// in as the stand-in user instead, and that code sits behind `import.meta.env.DEV`, so a
// build leaves it out.

import { standInSession } from "./standInSession";
import { supabaseSession } from "./supabaseSession";

/** Starting while a kept session is read back; "ended" when it couldn't be renewed or the API refused it. */
export type SessionStatus = "starting" | "signed-out" | "ended" | "signed-in";

/** What happened to the session outside this tab's own sign-in and sign-out. */
export type SessionChange =
  { kind: "renewed"; token: string } | { kind: "ended" } | { kind: "signed-out" };

/** Where a session comes from and is kept: Supabase's Auth client, or the stand-in. */
export type SessionStore = {
  readonly standIn: boolean;
  /** The session kept from before, such as before a reload or in another tab. */
  restore(): Promise<string | null>;
  watch(onChange: (change: SessionChange) => void): void;
  /** The access token. The stand-in needs no email or password. */
  signIn(credentials?: { email: string; password: string }): Promise<string>;
  /** Forgets the session in this browser, even when the server can't be reached. */
  signOut(): Promise<void>;
};

export type Session = ReturnType<typeof createSession>;

export function createSession(store: SessionStore) {
  let status: SessionStatus = "starting";
  let token: string | null = null;
  const listeners = new Set<() => void>();

  function set(next: SessionStatus, nextToken: string | null) {
    token = nextToken;
    if (next === status) return;
    status = next;
    listeners.forEach((listener) => listener());
  }

  store.watch((change) => {
    if (change.kind === "renewed") set("signed-in", change.token);
    // Signed out in another tab: the sign-in screen, with no line about an ended session.
    else if (change.kind === "signed-out") set("signed-out", null);
    else if (status === "signed-in") set("ended", null);
  });

  const ready = store.restore().then(
    (kept) => {
      if (status === "starting") set(kept ? "signed-in" : "signed-out", kept);
    },
    () => set("signed-out", null),
  );

  return {
    standIn: store.standIn,
    ready,
    status: () => status,
    accessToken: () => token,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async signIn(email: string, password: string) {
      set("signed-in", await store.signIn({ email, password }));
    },
    async signInAsStandIn() {
      set("signed-in", await store.signIn());
    },
    async signOut() {
      set("signed-out", null);
      await store.signOut();
    },
    /** The API refused the token (401): the sign-in screen, saying the session ended (U3). */
    endSession() {
      if (status !== "signed-in") return;
      set("ended", null);
      void store.signOut();
    },
  };
}

function storeForThisCopy(): SessionStore {
  if (import.meta.env.DEV) return standInSession();
  return supabaseSession({
    url: import.meta.env.SUPABASE_URL,
    publishableKey: import.meta.env.SUPABASE_PUBLISHABLE_KEY,
  });
}

export const session = createSession(storeForThisCopy());
