// npm run check: runs every check, even after one fails, so a single run shows every problem.
// It ends with a summary and fails if any check failed. --quick leaves out the end-to-end tests.
import { spawnSync } from "node:child_process";

const quick = process.argv.includes("--quick");

const GITLEAKS_HINT =
  "If gitleaks isn't installed: brew install gitleaks (Mac) or winget install -e --id Gitleaks.Gitleaks (Windows).";

const checks = [
  { name: "Prettier", command: "prettier --check ." },
  { name: "ESLint", command: "eslint . --max-warnings=0" },
  { name: "ruff format", command: "uv run ruff format --check backend" },
  { name: "ruff check", command: "uv run ruff check backend" },
  { name: "tsc", command: "tsc -p frontend" },
  { name: "ty", command: "uv run ty check backend" },
  {
    // Every commit on every branch, then the files on disk, where the git-ignored .env is allowed.
    name: "gitleaks",
    command:
      "gitleaks git --log-opts=--all --no-banner && gitleaks dir . --config .gitleaks-worktree.toml --no-banner",
    hint: GITLEAKS_HINT,
  },
  { name: "Backend tests and coverage", command: "npm run -s test:backend" },
  { name: "Frontend tests and coverage", command: "npm run -s test:frontend" },
  ...(quick ? [] : [{ name: "End-to-end tests", command: "npm run -s test:e2e" }]),
];

const results = checks.map((check) => {
  console.log(`\n=== ${check.name}`);
  const started = Date.now();
  const { status } = spawnSync(check.command, { shell: true, stdio: "inherit" });
  return { ...check, passed: status === 0, seconds: (Date.now() - started) / 1000 };
});

console.log("\n=== Summary");
for (const { name, passed, seconds } of results) {
  console.log(`${passed ? "pass" : "FAIL"}  ${name} (${seconds.toFixed(1)}s)`);
}

const failed = results.filter((result) => !result.passed);
for (const { hint } of failed) if (hint) console.log(`\n${hint}`);
console.log(
  failed.length
    ? `\n${failed.length} of ${results.length} checks failed.`
    : "\nEvery check passed.",
);
process.exitCode = failed.length ? 1 : 0;
