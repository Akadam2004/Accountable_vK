/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);

/**
 * The two settings a build puts in the bundle, for signing in with Supabase (spec N13, C19).
 * Nothing else comes from the environment. A build without either fails, naming it.
 */
function supabaseSettings(): Record<string, string> {
  const settings: Record<string, string | undefined> = {
    SUPABASE_URL: process.env.SUPABASE_URL?.trim().replace(/\/+$/, ""),
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY?.trim(),
  };
  const missing = Object.keys(settings).filter((name) => !settings[name]);
  if (missing.length > 0) {
    throw new Error(
      `The build needs ${missing.join(" and ")}. Add ${missing.length > 1 ? "them" : "it"} to .env, then build again.`,
    );
  }
  return Object.fromEntries(
    Object.entries(settings).map(([name, value]) => [
      `import.meta.env.${name}`,
      JSON.stringify(value),
    ]),
  );
}

export default defineConfig(({ command }) => ({
  plugins: [react()],
  define: command === "build" ? supabaseSettings() : {},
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
    // Each test's stand-in for the API, and any setting it changes, end with the test.
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // main.tsx only mounts <App />; src/test/ holds the tests' own helpers.
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/main.tsx"],
      reporter: [["text", { skipFull: true }]],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
}));
