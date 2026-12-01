import { describe, expect, it, vi } from "vitest";
import { stubApi } from "../test/api";
import { createSession } from "./session";
import { STAND_IN_KEY, standInSession } from "./standInSession";

/** Another tab of this browser writing to local storage, as the browser reports it here. */
function anotherTab(newValue: string | null) {
  window.dispatchEvent(new StorageEvent("storage", { key: STAND_IN_KEY, newValue }));
}

describe("the stand-in session (spec U8, C18)", () => {
  it("signs in with no password and keeps the token, so a reload stays signed in", async () => {
    const requests = stubApi({ "POST /_stand-in/sign-in": { access_token: "stand-in-token" } });
    const first = createSession(standInSession());
    await first.ready;
    await first.signInAsStandIn();
    expect(requests).toEqual([{ method: "POST", path: "/_stand-in/sign-in", body: undefined }]);
    expect(first.accessToken()).toBe("stand-in-token");

    const reloaded = createSession(standInSession());
    await reloaded.ready;
    expect(reloaded.status()).toBe("signed-in");
    expect(reloaded.accessToken()).toBe("stand-in-token");
  });

  it("forgets the token on Sign out, and another tab follows (spec U4)", async () => {
    stubApi({ "POST /_stand-in/sign-in": { access_token: "stand-in-token" } });
    const here = createSession(standInSession());
    await here.ready;
    await here.signInAsStandIn();
    const other = createSession(standInSession());
    await other.ready;

    await here.signOut();
    expect(localStorage.getItem(STAND_IN_KEY)).toBeNull();
    anotherTab(null);
    expect(other.status()).toBe("signed-out");
  });

  it("follows a sign-in in another tab", async () => {
    const other = createSession(standInSession());
    await other.ready;
    localStorage.setItem(STAND_IN_KEY, "stand-in-token");
    anotherTab("stand-in-token");
    expect(other.status()).toBe("signed-in");
  });

  it("says so when the API can't be reached or refuses", async () => {
    const session = createSession(standInSession());
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(session.signInAsStandIn()).rejects.toThrow("Couldn't reach Accountable");
    stubApi({});
    await expect(session.signInAsStandIn()).rejects.toThrow("Couldn't sign in. Try again.");
    expect(session.status()).toBe("signed-out");
  });

  it("still works when storage is blocked, until the page closes", async () => {
    stubApi({ "POST /_stand-in/sign-in": { access_token: "stand-in-token" } });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const session = createSession(standInSession());
    await session.ready;
    await session.signInAsStandIn();
    expect(session.status()).toBe("signed-in");
  });
});
