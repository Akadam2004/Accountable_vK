// Claude Code's PreToolUse hook for the reviewer subagent (.claude/agents/reviewer.md): it lets
// the reviewer run only shell commands that read. A subagent's tool list can't limit Bash to some
// commands, so this hook allows a short list of reading commands and blocks everything else,
// including anything it can't vouch for, such as $( ), backticks or a redirect into a file.

const BLOCKED =
  "Blocked by .claude/hooks/reviewer-read-only.mjs: the reviewer only runs commands that read. " +
  "Allowed: git diff, log, show, status, grep, blame, ls-files, ls-tree, rev-parse, rev-list, " +
  "merge-base, shortlog, describe and cat-file, git branch to list branches, and grep, find, " +
  "cat, head, tail, wc, ls, pwd, cd and echo, joined by |, &&, || or ;. No $( ), backticks, " +
  "<( ) or redirects into a file. Read another branch's files with git show <branch>:<path> " +
  "rather than checking it out, and use the Read, Grep and Glob tools for the rest.";

const PLAIN_READERS = new Set(["cat", "cd", "echo", "grep", "head", "ls", "pwd", "tail", "wc"]);
const GIT_READERS = new Set([
  "blame",
  "cat-file",
  "describe",
  "diff",
  "grep",
  "log",
  "ls-files",
  "ls-tree",
  "merge-base",
  "rev-list",
  "rev-parse",
  "shortlog",
  "show",
  "status",
]);
// git branch creates, renames or deletes a branch unless it's only listing.
const GIT_BRANCH_LISTING = new Set([
  "--show-current",
  "--list",
  "-a",
  "--all",
  "-r",
  "--remotes",
  "-v",
  "-vv",
  "--verbose",
]);
// Options that make a reading command write a file or run another program.
const GIT_WRITERS = /^(--output|--open-files-in-pager|-O)/;
const FIND_WRITERS = new Set([
  "-delete",
  "-exec",
  "-execdir",
  "-ok",
  "-okdir",
  "-fls",
  "-fprint",
  "-fprint0",
  "-fprintf",
]);

// Substitutions run another command, even inside double quotes.
const RUNS_COMMAND = /`|\$\(|[<>]\(/;
// A quoted string is masked first, so the separators and > inside it don't count. The mask is
// its index between two private-use characters, which a command won't contain.
const QUOTED = /'[^']*'|"(?:[^"\\]|\\.)*"/g;
const MASK = /(\d+)/g;
// Redirects that write nowhere: into /dev/null, or one output into the other (2>&1).
const HARMLESS_REDIRECT = /(?:\d|&)?>>?\s*\/dev\/null(?![\w/.-])|\d?>&\d/g;
const SEPARATOR = /\|\|?|&&?|;|\n/;

/** Each simple command's words, or null if the command could do more than run them. */
function simpleCommands(command) {
  if (RUNS_COMMAND.test(command)) return null;
  const quoted = [];
  const masked = command
    .replace(QUOTED, (text) => `${quoted.push(text.slice(1, -1)) - 1}`)
    .replace(HARMLESS_REDIRECT, " ");
  // A quote left over is unbalanced, and a > left over writes to a file.
  if (/['">]/.test(masked)) return null;
  return masked
    .split(SEPARATOR)
    .map((part) => part.split(/\s+/).filter(Boolean))
    .filter((words) => words.length > 0)
    .map((words) => words.map((word) => word.replace(MASK, (_, index) => quoted[index])));
}

function gitReads(args) {
  const [subcommand, ...rest] = args[0] === "--no-pager" ? args.slice(1) : args;
  if (rest.some((arg) => GIT_WRITERS.test(arg))) return false;
  if (subcommand === "branch") return rest.every((arg) => GIT_BRANCH_LISTING.has(arg));
  return GIT_READERS.has(subcommand);
}

function reads([name, ...args]) {
  if (PLAIN_READERS.has(name)) return true;
  if (name === "find") return !args.some((arg) => FIND_WRITERS.has(arg));
  if (name === "git") return gitReads(args);
  return false;
}

function onlyReads(command) {
  const commands = simpleCommands(command);
  return commands !== null && commands.every(reads);
}

let call;
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
try {
  call = JSON.parse(Buffer.concat(chunks).toString("utf8"));
} catch {
  // A guard that can't read its input refuses, rather than letting a command through unchecked.
  console.error("reviewer-read-only.mjs couldn't read the tool call, so it was blocked.");
  process.exit(2);
}

const command = call.tool_input?.command;
if (typeof command !== "string" || !onlyReads(command)) {
  const decision = { permissionDecision: "deny", permissionDecisionReason: BLOCKED };
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", ...decision } }));
}
