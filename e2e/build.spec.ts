import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

// Plain words, so gitleaks has nothing to find.
const FAKE_SETTINGS = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
};

/** Builds the frontend into a folder of its own, as `npm start` builds it. */
function build(settings: Record<string, string>) {
  const outDir = mkdtempSync(path.join(os.tmpdir(), "accountable-build-"));
  const result = spawnSync(
    "npm",
    ["run", "build", "--workspace", "frontend", "--", "--outDir", outDir, "--emptyOutDir"],
    {
      encoding: "utf8",
      shell: process.platform === "win32",
      env: { ...process.env, SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "", ...settings },
    },
  );
  return { outDir, status: result.status, output: `${result.stdout}${result.stderr}` };
}

/** Every script in the build, as one text. */
function scripts(outDir: string): string {
  const assets = path.join(outDir, "assets");
  return readdirSync(assets)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(path.join(assets, file), "utf8"))
    .join("\n");
}

test("a build signs in with Supabase only, and leaves the stand-in out (spec C18)", async () => {
  test.setTimeout(120_000);
  const { outDir, status, output } = build(FAKE_SETTINGS);
  try {
    expect(status, output).toBe(0);
    const bundle = scripts(outDir);
    expect(bundle).not.toContain("Sign in as Alex Morgan");
    expect(bundle).not.toContain("_stand-in");
    expect(bundle).toContain("Need an account? Ask whoever looks after Accountable for your team.");
    expect(bundle).toContain("current-password");
    expect(bundle).toContain(FAKE_SETTINGS.SUPABASE_URL);

    // The page has no inline script, which the content security policy would block: the theme
    // is set by theme.js, loaded from the app's own address at the top of the head (3.5, 3.7).
    const page = readFileSync(path.join(outDir, "index.html"), "utf8");
    expect(page.match(/<script>/g)).toBeNull();
    expect(page).toContain('<script src="/theme.js"></script>');
    expect(page.indexOf('<script src="/theme.js"></script>')).toBeLessThan(page.indexOf("<title>"));
    expect(readFileSync(path.join(outDir, "theme.js"), "utf8")).toContain("accountable-theme");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

for (const missing of Object.keys(FAKE_SETTINGS)) {
  test(`a build without ${missing} fails, naming it (spec N13)`, async () => {
    test.setTimeout(120_000);
    const settings = Object.fromEntries(
      Object.entries(FAKE_SETTINGS).filter(([name]) => name !== missing),
    );
    const { outDir, status, output } = build(settings);
    rmSync(outDir, { recursive: true, force: true });
    expect(status).not.toBe(0);
    expect(output).toContain(`The build needs ${missing}.`);
  });
}
