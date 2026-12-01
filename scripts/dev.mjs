// `npm run dev`: checks what Accountable needs, installs what's missing, and starts
// the API and the web app together. It uses Node's built-ins only, because it runs
// before `npm install`.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const API_PORT = 8000;
const WEB_PORT = 5173;
const ADDRESS = `http://localhost:${WEB_PORT}`;

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: isWindows });
  return result.status === 0;
}

// 1. Node
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 24) {
  stop(
    `Accountable needs Node.js 24 or later, and this computer has Node.js ${process.versions.node}. ` +
      "Install the current version from https://nodejs.org/en/download and run npm run dev again.",
  );
}

// 2. uv
const uv = spawnSync("uv", ["--version"], { cwd: root, encoding: "utf8", shell: isWindows });
if (uv.error || uv.status !== 0) {
  stop(
    "uv isn't installed. Install it from https://docs.astral.sh/uv/getting-started/installation/ " +
      "and run npm run dev again.",
  );
}

// 3. Installs
if (!existsSync(path.join(root, "node_modules"))) {
  console.log("Installing the web app's packages. This takes a minute the first time.");
  if (!run("npm", ["install"])) {
    stop("npm install didn't finish. Check the messages above, then run npm run dev again.");
  }
}
if (!run("uv", ["sync", "--quiet"])) {
  stop("uv sync didn't finish. Check the messages above, then run npm run dev again.");
}

// 4. Ports
function portIsFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

const findCommand = (port) => (isWindows ? `netstat -ano | findstr :${port}` : `lsof -i :${port}`);

for (const [port, what] of [
  [API_PORT, "the API"],
  [WEB_PORT, "the web app"],
]) {
  if (!(await portIsFree(port))) {
    stop(
      `Port ${port} is already in use, so ${what} can't start. Perhaps Accountable is already running ` +
        `in another window: if so, use that one, or stop it with Ctrl+C. To see what is using the port, run ` +
        `${findCommand(port)}. Then run npm run dev again.`,
    );
  }
}

// 5. Start, on the local SQLite file with stand-in sign-in (spec N1, C18). The Supabase
// settings are taken out, so this copy never touches Supabase, even with them in .env.
const dataDir = path.join(root, "data");
mkdirSync(dataDir, { recursive: true });
const env = {
  ...process.env,
  DATABASE_URL: `sqlite:///${path.join(dataDir, "accountable.db").replaceAll("\\", "/")}`,
  ACCOUNTABLE_STAND_IN: "1",
};
for (const name of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ACCOUNTABLE_SERVE_FRONTEND"]) {
  delete env[name];
}

const require = createRequire(import.meta.url);
const concurrentlyPackage = require.resolve("concurrently/package.json", { paths: [root] });
const { bin } = JSON.parse(readFileSync(concurrentlyPackage, "utf8"));
const concurrentlyBin = path.join(
  path.dirname(concurrentlyPackage),
  typeof bin === "string" ? bin : bin.concurrently,
);

const child = spawn(
  process.execPath,
  [
    concurrentlyBin,
    "--kill-others",
    "--names",
    "api,web",
    "--prefix-colors",
    "cyan,green",
    `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT}`,
    "npm run dev --workspace frontend",
  ],
  // On Mac and Linux the servers get a process group of their own, so Ctrl+C reaches them
  // once, through concurrently, rather than twice (once from the terminal as well), which
  // made them print errors while stopping. On Windows, Ctrl+C reaches the whole console.
  { cwd: root, env, stdio: "inherit", detached: !isWindows },
);

process.on("SIGINT", () => {
  if (!isWindows) child.kill("SIGINT");
});
process.on("SIGTERM", () => child.kill("SIGTERM"));
// Closing the terminal window stops the servers too, rather than leaving them running.
process.on("SIGHUP", () => child.kill("SIGTERM"));
child.on("exit", (code) => process.exit(code ?? 0));

// 6. Address
async function answers(url) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

const started = Date.now();
while (Date.now() - started < 120_000) {
  if (
    (await answers(`http://127.0.0.1:${API_PORT}/api/health`)) &&
    (await answers(`http://127.0.0.1:${WEB_PORT}/`))
  ) {
    console.log(
      `\nAccountable is running at ${ADDRESS}\nOpen it in your browser. Press Ctrl+C here to stop it.\n`,
    );
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 300));
}
