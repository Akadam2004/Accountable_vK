import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";

// The tests run on ports of their own (8001 and 5174), with a database of their own,
// so they work while `npm run dev` is running and never touch the student's data.
const API_PORT = 8001;
const WEB_PORT = 5174;
const databaseFile = path.join(os.tmpdir(), "accountable-e2e.db").replaceAll("\\", "/");

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  // A stray test.only would quietly skip every other test, so refuse it.
  forbidOnly: true,
  // In CI, an HTML report too, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: {
        DATABASE_URL: `sqlite:///${databaseFile}`,
        ACCOUNTABLE_TEST_RESET: "1",
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npm run dev --workspace frontend",
      url: `http://127.0.0.1:${WEB_PORT}`,
      env: {
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
        ACCOUNTABLE_API_PORT: String(API_PORT),
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
