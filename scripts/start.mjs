// `npm start`: builds the web app, then runs the built app on this computer the way Render
// runs it, against Supabase, with the settings in .env (spec N14). It uses Node's built-ins
// only, like `npm run dev`.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const PORT = 8000;
const ADDRESS = `http://localhost:${PORT}`;
const SETTINGS = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

// 1. Port
if (!(await portIsFree(PORT))) {
  const find = isWindows ? `netstat -ano | findstr :${PORT}` : `lsof -i :${PORT}`;
  stop(
    `Port ${PORT} is already in use, so the built app can't start. Perhaps it's already running ` +
      `in another window, or npm run dev is: stop it with Ctrl+C. To see what is using the port, ` +
      `run ${find}. Then run npm start again.`,
  );
}

// 2. Settings, from .env (spec N13)
const settingsFile = path.join(root, ".env");
if (!existsSync(settingsFile)) {
  stop(
    "npm start runs against Supabase, and needs its settings in a file called .env in this " +
      `folder. Add ${SETTINGS.join(", ")} to it, then run npm start again.`,
  );
}
process.loadEnvFile(settingsFile);
const missing = SETTINGS.filter((name) => !process.env[name]?.trim());
if (missing.length > 0) {
  stop(
    `.env needs ${missing.join(", ")}. Add ${missing.length > 1 ? "them" : "it"}, then run npm start again.`,
  );
}

// 3. Build the web app, with the Supabase address and publishable key in it
console.log("Building the web app.");
const build = spawnSync("npm", ["run", "build", "--workspace", "frontend"], {
  cwd: root,
  stdio: "inherit",
  shell: isWindows,
});
if (build.status !== 0) {
  stop("The web app didn't build. Check the messages above, then run npm start again.");
}

// 4. Start the API, which serves the built app too, never with stand-in sign-in (spec C18)
const env = { ...process.env, ACCOUNTABLE_SERVE_FRONTEND: "1" };
delete env.ACCOUNTABLE_STAND_IN;
delete env.ACCOUNTABLE_TEST_RESET;
const api = spawn(
  "uv",
  ["run", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", String(PORT)],
  { cwd: root, env, stdio: "inherit", shell: isWindows },
);
// Ctrl+C reaches the API from the terminal too, so wait for it to stop rather than leave it.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => api.kill("SIGTERM"));
api.on("exit", (code) => process.exit(code ?? 0));

// 5. Address
const started = Date.now();
while (Date.now() - started < 120_000) {
  try {
    if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) {
      console.log(
        `\nAccountable is running at ${ADDRESS}, against Supabase.\n` +
          "What you do in it is real. Press Ctrl+C here to stop it.\n",
      );
      break;
    }
  } catch {
    // Not answering yet.
  }
  await new Promise((resolve) => setTimeout(resolve, 300));
}
