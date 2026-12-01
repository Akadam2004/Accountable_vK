import { test as base, expect, type APIRequestContext } from "@playwright/test";

export const API_URL = "http://127.0.0.1:8001";
export const WEB_URL = "http://127.0.0.1:5174";

/** Where the browser keeps the stand-in's token (`frontend/src/lib/standInSession.ts`). */
export const STAND_IN_KEY = "accountable-stand-in";

/** The stand-in's token, which the API makes when it starts and keeps until it stops. */
export async function standInToken(request: APIRequestContext): Promise<string> {
  const response = await request.post(`${API_URL}/api/_stand-in/sign-in`);
  expect(response.ok(), "signing in as the stand-in").toBeTruthy();
  return ((await response.json()) as { access_token: string }).access_token;
}

/** A browser that holds `token` as the stand-in's session, as after signing in. */
export function signedInState(token: string) {
  return {
    cookies: [],
    origins: [{ origin: WEB_URL, localStorage: [{ name: STAND_IN_KEY, value: token }] }],
  };
}

type Fixtures = {
  /** Each test starts signed in as Alex Morgan; `test.use({ signedIn: false })` starts signed out. */
  signedIn: boolean;
  /** Messages a test expects in the console, such as the 500 in the rollback test. */
  allowedMessages: (string | RegExp)[];
  allowConsole: (message: string | RegExp) => void;
};

/**
 * Every test starts from fresh sample data, signed in as the stand-in (spec C18, N8), and
 * fails on any console error or warning, or any uncaught page error.
 */
export const test = base.extend<Fixtures>({
  signedIn: [true, { option: true }],
  // Held in the browser's storage from the start, so a sign-out and a reload stay signed out.
  storageState: async ({ signedIn, request }, use) => {
    await use(signedIn ? signedInState(await standInToken(request)) : undefined);
  },
  allowedMessages: async ({}, use) => {
    await use([]);
  },
  allowConsole: async ({ allowedMessages }, use) => {
    await use((message) => {
      allowedMessages.push(message);
    });
  },
  page: async ({ page, request, allowedMessages }, use) => {
    const reset = await request.post(`${API_URL}/api/_test/reset`);
    expect(reset.ok(), "resetting the test database").toBeTruthy();

    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        problems.push(`${message.type()}: ${message.text()}`);
      }
    });
    page.on("pageerror", (error) => {
      problems.push(`page error: ${error.message}`);
    });

    await use(page);

    const unexpected = problems.filter(
      (problem) =>
        !allowedMessages.some((allowed) =>
          typeof allowed === "string" ? problem.includes(allowed) : allowed.test(problem),
        ),
    );
    expect(unexpected, "the browser console should be clean").toEqual([]);
  },
});

export { expect };
