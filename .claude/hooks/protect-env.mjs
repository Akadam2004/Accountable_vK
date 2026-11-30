// Claude Code's PreToolUse hook (.claude/settings.json): stops Claude editing .env, which holds
// the secrets. It blocks the file tools on a file named .env, and any shell command that names
// .env, since a command can write to a file in too many ways to tell a read from an edit.
// The person edits .env themselves.
import { realpathSync } from "node:fs";
import path from "node:path";

const BLOCKED =
  "Blocked by .claude/hooks/protect-env.mjs: Claude doesn't edit .env, which holds the secrets. " +
  "Ask the person to change it themselves. Shell commands that name .env are blocked too, " +
  "even ones that only read it.";

// .env as a whole name, so process.env and .env.example don't count.
const NAMES_ENV = /(^|[^\w.-])\.env(?![\w.-])/i;

function isEnv(file, cwd) {
  if (typeof file !== "string" || file === "") return false;
  const resolved = path.resolve(cwd, file);
  let real = resolved;
  try {
    real = realpathSync(resolved);
  } catch {
    // A file that doesn't exist yet has no link to follow.
  }
  return [resolved, real].some((name) => path.basename(name).toLowerCase() === ".env");
}

function blocks({ tool_input: input = {}, cwd = process.cwd() }) {
  if (typeof input.command === "string") return NAMES_ENV.test(input.command);
  return isEnv(input.file_path, cwd) || isEnv(input.notebook_path, cwd);
}

let call;
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
try {
  call = JSON.parse(Buffer.concat(chunks).toString("utf8"));
} catch {
  // A guard that can't read its input refuses, rather than letting an edit through unchecked.
  console.error("protect-env.mjs couldn't read the tool call, so it was blocked.");
  process.exit(2);
}

if (blocks(call)) {
  const decision = { permissionDecision: "deny", permissionDecisionReason: BLOCKED };
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", ...decision } }));
}
