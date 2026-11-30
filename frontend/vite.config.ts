/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: webPort,
    strictPort: true,
    // An IPv4 address, so `localhost` can't resolve to IPv6 and miss the API.
    proxy: { "/api": `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["src/test/setup.ts"],
    // Node's own localStorage, which is empty without a file, would hide jsdom's.
    execArgv: ["--no-experimental-webstorage"],
    // A stray it.only would quietly skip every other test, so refuse it.
    allowOnly: false,
    // Each test's stand-in for the API ends with the test.
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // main.tsx only mounts <App />; src/test/ holds the tests' own helpers.
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/main.tsx"],
      reporter: [["text", { skipFull: true }]],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
