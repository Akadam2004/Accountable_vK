// Claude Code's Stop hook (.claude/settings.json): when Claude finishes a turn, it runs
// npm run check:quick. If that fails, it blocks the stop and sends Claude what failed to fix.
// It blocks once: when Claude stops again after a block (stop_hook_active), it lets it stop,
// so it can't loop forever.
import { spawnSync } from "node:child_process";

// Enough for a few failing checks' output without flooding the conversation.
const MAX_CHARS = 30_000;

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
if (input.stop_hook_active) process.exit(0);

const run = spawnSync("npm run -s check:quick 2>&1", {
  shell: true,
  cwd: process.env.CLAUDE_PROJECT_DIR ?? input.cwd,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
});
if (run.status === 0) process.exit(0);

const reason =
  "npm run check:quick failed. Fix what it found, without weakening any rule, then run it " +
  "again before you finish. This hook won't block a second time.\n\n" +
  failures(run.stdout || String(run.error));
console.log(JSON.stringify({ decision: "block", reason }));

/**
 * scripts/check.mjs prints each check's output under "=== <name>", then a summary with a
 * "pass" or "FAIL" line for each check. Only the failed checks' output and the summary are
 * sent: a passing check's output, such as a coverage table, says nothing to fix.
 */
function failures(output) {
  const summaryAt = output.lastIndexOf("\n=== Summary\n");
  if (summaryAt === -1) return shorten(output);
  const summary = output.slice(summaryAt + 1);
  const names = [...summary.matchAll(/^(?:pass|FAIL) {2}(.+) \(/gm)].map((match) => match[1]);
  const failed = new Set([...summary.matchAll(/^FAIL {2}(.+) \(/gm)].map((match) => match[1]));
  const kept = [];
  let check = null;
  for (const line of output.slice(0, summaryAt).split("\n")) {
    if (line.startsWith("=== ") && names.includes(line.slice(4))) check = line.slice(4);
    if (failed.has(check)) kept.push(line);
  }
  return shorten([...kept, "", summary].join("\n"));
}

function shorten(text) {
  if (text.length <= MAX_CHARS) return text;
  const half = MAX_CHARS / 2;
  return `${text.slice(0, half)}\n… (cut) …\n${text.slice(-half)}`;
}
