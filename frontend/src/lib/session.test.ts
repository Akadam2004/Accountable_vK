import { describe, expect, it, vi } from "vitest";
import { createSession, type SessionChange, type SessionStore } from "./session";

/** A store that keeps `kept`, and reports changes when the test says. */
function fakeStore(kept: string | null = null) {
  let report: (change: SessionChange) => void = () => {};
  const store: SessionStore = {
    standIn: false,
    restore: async () => kept,
    watch: (onChange) => {
      report = onChange;
    },
    signIn: vi.fn(async () => "new-token"),
    signOut: vi.fn(async () => {}),
  };
  return { store, report: (change: SessionChange) => report(change) };
}

async function started(kept: string | null = null) {
  const fake = fakeStore(kept);
  const session = createSession(fake.store);
  expect(session.status()).toBe("starting");
  await session.ready;
  return { session, ...fake };
}

describe("the session", () => {
  it("starts signed out, and signs in", async () => {
    const { session, store } = await started();
    expect(session.status()).toBe("signed-out");
    expect(session.accessToken()).toBeNull();

    await session.signIn("alex@example.com", "secret");
    expect(store.signIn).toHaveBeenCalledWith({ email: "alex@example.com", password: "secret" });
    expect(session.status()).toBe("signed-in");
    expect(session.accessToken()).toBe("new-token");
  });

  it("starts signed in with a session kept from before (spec U3)", async () => {
    const { session } = await started("kept-token");
    expect(session.status()).toBe("signed-in");
    expect(session.accessToken()).toBe("kept-token");
  });

  it("stays signed out when a sign-in fails", async () => {
    const { session, store } = await started();
    vi.mocked(store.signIn).mockRejectedValueOnce(
      new Error("That email and password don't match."),
    );
    await expect(session.signIn("alex@example.com", "wrong")).rejects.toThrow("don't match");
    expect(session.status()).toBe("signed-out");
  });

  it("takes the renewed token", async () => {
    const { session, report } = await started("old-token");
    report({ kind: "renewed", token: "renewed-token" });
    expect(session.status()).toBe("signed-in");
    expect(session.accessToken()).toBe("renewed-token");
  });

  it("ends when the API refuses the token, and forgets it (spec U3)", async () => {
    const { session, store } = await started("kept-token");
    const heard = vi.fn();
    session.subscribe(heard);
    session.endSession();
    expect(session.status()).toBe("ended");
    expect(session.accessToken()).toBeNull();
    expect(store.signOut).toHaveBeenCalled();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("ends when it can't be renewed (spec U3)", async () => {
    const { session, report } = await started("kept-token");
    report({ kind: "ended" });
    expect(session.status()).toBe("ended");
  });

  it("goes back to signed out on Sign out, and after a session ended (spec U4)", async () => {
    const { session, store } = await started("kept-token");
    session.endSession();
    await session.signIn("alex@example.com", "secret");
    await session.signOut();
    expect(session.status()).toBe("signed-out");
    expect(store.signOut).toHaveBeenCalledTimes(2);
  });

  it("follows a sign-out in another tab, with no line about an ended session", async () => {
    const { session, report } = await started("kept-token");
    report({ kind: "ended" });
    report({ kind: "signed-out" });
    expect(session.status()).toBe("signed-out");
  });

  it("ignores an ended session when nobody is signed in", async () => {
    const { session, report } = await started();
    session.endSession();
    report({ kind: "ended" });
    expect(session.status()).toBe("signed-out");
  });

  it("stops telling a listener once it unsubscribes", async () => {
    const { session } = await started("kept-token");
    const heard = vi.fn();
    const unsubscribe = session.subscribe(heard);
    unsubscribe();
    await session.signOut();
    expect(heard).not.toHaveBeenCalled();
  });

  it("starts signed out when the kept session can't be read", async () => {
    const { store } = fakeStore();
    store.restore = async () => {
      throw new Error("Storage is blocked.");
    };
    const session = createSession(store);
    await session.ready;
    expect(session.status()).toBe("signed-out");
  });
});
