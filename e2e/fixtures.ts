import { test as base, expect } from "@playwright/test";

export const API_URL = "http://127.0.0.1:8001";

type Fixtures = {
  /** Messages a test expects in the console, such as the 500 in the rollback test. */
  allowedMessages: (string | RegExp)[];
  allowConsole: (message: string | RegExp) => void;
};

/**
 * Every test starts from fresh sample data and fails on any console error or warning,
 * or any uncaught page error.
 */
export const test = base.extend<Fixtures>({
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
