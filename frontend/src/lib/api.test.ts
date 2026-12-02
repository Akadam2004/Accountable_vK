import { afterEach, describe, expect, it, vi } from "vitest";
import { fileReply, stubApi } from "../test/api";
import { api, ApiError, download, get, patch, post, remove } from "./api";
import { session } from "./session";

/** The headers of each request the app sent. */
function captureHeaders(status = 200) {
  const sent: Record<string, string>[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit = {}) => {
    sent.push({ ...(init.headers as Record<string, string>) });
    return status === 204 ? new Response(null, { status }) : Response.json({}, { status });
  });
  return sent;
}

async function signIn() {
  stubApi({ "POST /_stand-in/sign-in": { access_token: "the-token" } });
  await session.ready;
  await session.signInAsStandIn();
}

afterEach(() => session.signOut());

describe("the API", () => {
  it("sends the session's token with every call (spec 3.6)", async () => {
    await signIn();
    const sent = captureHeaders();
    await get("/deals");
    await post("/deals", { name: "Rollout" });
    expect(sent).toEqual([
      { Authorization: "Bearer the-token" },
      { Authorization: "Bearer the-token", "Content-Type": "application/json" },
    ]);
  });

  it("sends no token when nobody is signed in", async () => {
    const sent = captureHeaders();
    await get("/health");
    expect(sent).toEqual([{}]);
  });

  it("ends the session when the API refuses the token (spec U3)", async () => {
    await signIn();
    vi.stubGlobal("fetch", async () =>
      Response.json({ detail: "Sign in to continue." }, { status: 401 }),
    );
    await expect(get("/deals")).rejects.toThrow("Sign in to continue.");
    expect(session.status()).toBe("ended");
  });

  it("gives an error with each field's message", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json(
        { detail: "Name is required.", errors: [{ field: "name", message: "Name is required." }] },
        { status: 422 },
      ),
    );
    const error = await patch("/deals/3", { name: "" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fieldMessage("name")).toBe("Name is required.");
  });

  it("says when Accountable can't be reached, and when a reply isn't JSON", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(get("/deals")).rejects.toThrow("Couldn't reach Accountable");
    vi.stubGlobal("fetch", async () => new Response("Bad gateway", { status: 502 }));
    await expect(api("/deals")).rejects.toThrow("Something went wrong. Try again.");
  });

  it("gives nothing for a 204", async () => {
    captureHeaders(204);
    await expect(remove("/deals/3?version=1")).resolves.toBeUndefined();
  });
});

describe("download", () => {
  it("returns the file with the name its Content-Disposition gives, sending the token", async () => {
    await signIn();
    const requests = stubApi({
      "POST /export/contacts": fileReply("ID\r\n", "accountable-contacts-2026-12-02.csv"),
    });
    const sent: Record<string, string>[] = [];
    const fetchStub = globalThis.fetch;
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      sent.push({ ...(init.headers as Record<string, string>) });
      return fetchStub(url, init);
    });

    const file = await download("/export/contacts", "POST", { ids: [2, 1] });

    expect(file.filename).toBe("accountable-contacts-2026-12-02.csv");
    expect(file.blob.size).toBe("ID\r\n".length);
    expect(requests).toEqual([{ method: "POST", path: "/export/contacts", body: { ids: [2, 1] } }]);
    expect(sent[0].Authorization).toBe("Bearer the-token");
  });

  it("ends the session on a 401, and gives the API's plain-English reason for an error", async () => {
    await signIn();
    vi.stubGlobal("fetch", async () =>
      Response.json({ detail: "Sign in to continue." }, { status: 401 }),
    );
    await expect(download("/export")).rejects.toThrow("Sign in to continue.");
    expect(session.status()).toBe("ended");

    vi.stubGlobal("fetch", async () =>
      Response.json({ detail: "That kind of record can't be exported." }, { status: 404 }),
    );
    await expect(download("/export/teams", "POST", { ids: [] })).rejects.toThrow(
      "That kind of record can't be exported.",
    );
  });
});
