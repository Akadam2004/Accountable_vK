import type { AuthChangeEvent, Session as SupabaseSession } from "@supabase/supabase-js";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createSession } from "./session";
import { SESSION_KEY, supabaseSession, UNREACHABLE, WRONG_PASSWORD } from "./supabaseSession";

const URL = "https://example.supabase.co";
const KEY = "test-publishable-key";

type Listener = (event: AuthChangeEvent, session: SupabaseSession | null) => void;

/** A stand-in for Supabase's client, with only the Auth calls the app makes. */
function fakeSupabase(kept: string | null = null) {
  let listener: Listener = () => {};
  const auth = {
    getSession: vi.fn(async () => ({
      data: { session: kept ? ({ access_token: kept } as SupabaseSession) : null },
      error: null,
    })),
    onAuthStateChange: vi.fn((callback: Listener) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: () => {} } } };
    }),
    signInWithPassword: vi.fn(async () => ({
      data: { session: { access_token: "supabase-token" }, user: {} },
      error: null,
    })),
    signOut: vi.fn(async () => ({ error: null })),
  };
  const createClient = vi.fn(() => ({ auth }));
  return {
    auth,
    createClient,
    announce: (event: AuthChangeEvent, session: SupabaseSession | null) => listener(event, session),
  };
}

async function started(kept: string | null = null) {
  const fake = fakeSupabase(kept);
  const session = createSession(
    supabaseSession({
      url: URL,
      publishableKey: KEY,
      createClient: fake.createClient as never,
    }),
  );
  await session.ready;
  return { session, ...fake };
}

describe("signing in with Supabase", () => {
  it("gives the client only the publishable key (spec C19)", async () => {
    const { createClient } = await started();
    expect(createClient).toHaveBeenCalledWith(URL, KEY, {
      auth: expect.objectContaining({ persistSession: true, autoRefreshToken: true }),
    });
  });

  it("signs in with an email and a password (spec U2)", async () => {
    const { session, auth } = await started();
    await session.signIn("alex@example.com", "secret");
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: "alex@example.com",
      password: "secret",
    });
    expect(session.status()).toBe("signed-in");
    expect(session.accessToken()).toBe("supabase-token");
  });

  it("says when the email and password don't match (spec U2)", async () => {
    const { session, auth } = await started();
    auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: new AuthApiError("Invalid login credentials", 400, "invalid_credentials"),
    } as never);
    await expect(session.signIn("alex@example.com", "wrong")).rejects.toThrow(WRONG_PASSWORD);
    expect(session.status()).toBe("signed-out");
  });

  it("says when Supabase can't be reached (spec U2)", async () => {
    const { session, auth } = await started();
    auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: new AuthRetryableFetchError("Failed to fetch", 0),
    } as never);
    await expect(session.signIn("alex@example.com", "secret")).rejects.toThrow(UNREACHABLE);
    auth.signInWithPassword.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(session.signIn("alex@example.com", "secret")).rejects.toThrow(UNREACHABLE);
  });

  it("stays signed in with a session kept from before (spec U3)", async () => {
    const { session } = await started("kept-token");
    expect(session.status()).toBe("signed-in");
    expect(session.accessToken()).toBe("kept-token");
  });

  it("takes the token Supabase renews in the background (spec U3)", async () => {
    const { session, announce } = await started("kept-token");
    announce("TOKEN_REFRESHED", { access_token: "renewed-token" } as SupabaseSession);
    expect(session.accessToken()).toBe("renewed-token");
  });

  it("ends the session when it can't be renewed (spec U3)", async () => {
    const { session, announce } = await started("kept-token");
    announce("SIGNED_OUT", null);
    expect(session.status()).toBe("ended");
  });

  it("signs out this browser only, and forgets the session even when that fails (spec U4)", async () => {
    const { session, auth, announce } = await started("kept-token");
    localStorage.setItem(SESSION_KEY, "the session");
    auth.signOut.mockImplementationOnce(async () => {
      announce("SIGNED_OUT", null);
      throw new TypeError("Failed to fetch");
    });
    await session.signOut();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    // Its own sign-out isn't a session that ended.
    expect(session.status()).toBe("signed-out");
  });

  it("follows a sign-out in another tab (spec U4)", async () => {
    const { session } = await started("kept-token");
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY, newValue: null }));
    expect(session.status()).toBe("signed-out");
  });
});
