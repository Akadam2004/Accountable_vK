// Signing in with Supabase (spec U2, U3, U4, C19), through its Auth client, which holds only
// the publishable key. The client keeps the session in local storage, so a reload or a new
// tab stays signed in, and renews it in the background while the app is open.

import {
  createClient as createSupabaseClient,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from "@supabase/supabase-js";
import type { SessionStore } from "./session";

/** Where Supabase's client keeps the session in local storage. */
export const SESSION_KEY = "accountable-session";
export const WRONG_PASSWORD = "That email and password don't match.";
export const UNREACHABLE =
  "Couldn't reach the sign-in service. Check your internet connection and try again.";

type Auth = Pick<
  SupabaseClient["auth"],
  "getSession" | "onAuthStateChange" | "signInWithPassword" | "signOut"
>;

type Settings = {
  url: string;
  publishableKey: string;
  /** Supabase's own, or a stand-in for it in the tests. */
  createClient?: (
    url: string,
    publishableKey: string,
    options: Parameters<typeof createSupabaseClient>[2],
  ) => { auth: Auth };
};

function forget() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage is blocked, so nothing was kept.
  }
}

export function supabaseSession({
  url,
  publishableKey,
  createClient = createSupabaseClient,
}: Settings): SessionStore {
  const { auth } = createClient(url, publishableKey, {
    auth: {
      storageKey: SESSION_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  let signingOut = false;

  return {
    standIn: false,
    async restore() {
      const { data } = await auth.getSession();
      return data.session?.access_token ?? null;
    },
    watch(onChange) {
      auth.onAuthStateChange((event, current) => {
        if (current) onChange({ kind: "renewed", token: current.access_token });
        // Not this tab's own sign-out, so the session couldn't be renewed (U3).
        else if (event === "SIGNED_OUT" && !signingOut) onChange({ kind: "ended" });
      });
      // Signed out in another tab of this browser (U4).
      window.addEventListener("storage", (event) => {
        if (event.key === SESSION_KEY && event.newValue === null) {
          onChange({ kind: "signed-out" });
        }
      });
    },
    async signIn(credentials) {
      if (!credentials) throw new Error(WRONG_PASSWORD);
      let result: Awaited<ReturnType<Auth["signInWithPassword"]>>;
      try {
        result = await auth.signInWithPassword(credentials);
      } catch {
        throw new Error(UNREACHABLE);
      }
      const { data, error } = result;
      if (error || !data.session) {
        throw new Error(isAuthRetryableFetchError(error) ? UNREACHABLE : WRONG_PASSWORD);
      }
      return data.session.access_token;
    },
    async signOut() {
      signingOut = true;
      try {
        // Supabase's default scope signs the person out on every device.
        await auth.signOut({ scope: "local" });
      } catch {
        // Supabase can't be reached: the session is forgotten here all the same.
      } finally {
        forget();
        signingOut = false;
      }
    },
  };
}
