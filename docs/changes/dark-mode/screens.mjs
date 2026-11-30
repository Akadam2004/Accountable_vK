// A one-off check for the dark-mode change (plan.md, phases 1, 2 and 5), kept as a record like
// the mockups. It isn't part of the app or its tests.
//
//   node docs/changes/dark-mode/screens.mjs capture <name> [--mode dark] [--reseed]
//   node docs/changes/dark-mode/screens.mjs compare <before> <after> [--strict]
//
// `capture` starts the API and the web app on ports 8001 and 5174, as the end-to-end tests do,
// and saves each screen as a PNG in tmp/dark-mode/<name>/, with the header area the toggle may
// change in areas.json. Every capture reads a copy of the same frozen database, and the API's
// clock and the browser's are stopped at the moment it was seeded, so two captures of the same
// code match pixel for pixel on any day. --reseed seeds a new frozen database first.
//
// `compare` decodes both captures on a canvas in Chrome, counts the pixels that differ outside
// the allowed area (the right end of the header row, from both captures), and saves an image of
// each screen that differs in tmp/dark-mode/diff-<before>-<after>/, with the differences in red
// (orange inside the allowed area). --strict allows no difference anywhere.
import { chromium } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const OUT = path.join(ROOT, "tmp", "dark-mode");
const FROZEN_DB = path.join(OUT, "frozen.db");
const FROZEN_TIME = path.join(OUT, "frozen.json");
const SERVING_DB = path.join(OUT, "serving.db");
const SERVER_LOG = path.join(OUT, "servers.log");
const API = "http://127.0.0.1:8001";
const WEB = "http://127.0.0.1:5174";
const VIEWPORT = { width: 1440, height: 900 };

// The backend with its clock stopped at the frozen moment (argv[1]), then either the seed or
// the API (argv[2]). Every backend module reads the time through `backend.clock`.
const FROZEN_BACKEND = `
import sys
from datetime import datetime
from backend import clock
frozen = datetime.fromisoformat(sys.argv[1])
clock.now = lambda: frozen
clock.today = lambda: frozen.date()
if sys.argv[2] == "seed":
    from backend import seed
    seed.main()
else:
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8001, log_level="warning")
`;

const link = (name) => (page) => page.getByRole("link", { name, exact: true });
const heading = (name) => (page) => page.getByRole("heading", { level: 1, name });
const firstCard = (page) => page.getByTestId("deal-card").first();

async function openDealFormWithErrors(page) {
  await page.getByRole("button", { name: "Add deal", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await panel.getByRole("button", { name: "Save deal" }).click();
  await panel.getByText("Name is required.").waitFor();
}

async function openDeleteDialog(page) {
  await page.getByRole("button", { name: "Delete Northwind Ltd" }).click();
  await page.getByRole("alertdialog", { name: "Delete Northwind Ltd?" }).waitFor();
}

// `area` is where the toggle may change things: the header row's right-hand content, or on
// record pages and the not-found pages, which have none, just the toggle.
const SCREENS = [
  {
    name: "dashboard",
    path: "/",
    ready: (page) => [
      page.getByTestId("revenue-total"),
      page.locator(".recharts-area-curve"),
      page.locator(".recharts-bar-rectangle").first(),
      page.getByTestId("funnel").locator("svg"),
    ],
  },
  { name: "organizations", path: "/organizations", ready: link("Northwind Ltd") },
  { name: "contacts", path: "/contacts", ready: link("Grace Liu") },
  { name: "deals", path: "/deals", ready: link("Annual contract") },
  { name: "pipeline", path: "/pipeline", ready: firstCard },
  { name: "organization", record: ["organizations", "Northwind Ltd"], area: "toggle" },
  { name: "contact", record: ["contacts", "Grace Liu"], area: "toggle" },
  { name: "deal", record: ["deals", "Annual contract"], area: "toggle" },
  {
    name: "missing-deal",
    path: "/deals/999999",
    ready: heading("That deal doesn't exist."),
    area: "toggle",
  },
  { name: "not-found", path: "/reports", ready: heading("Page not found"), area: "toggle" },
  {
    name: "deal-form-errors",
    path: "/deals",
    ready: link("Annual contract"),
    act: openDealFormWithErrors,
  },
  {
    name: "delete-dialog",
    path: "/organizations",
    ready: link("Northwind Ltd"),
    act: openDeleteDialog,
  },
  {
    name: "pipeline-1280",
    path: "/pipeline",
    ready: firstCard,
    viewport: { width: 1280, height: 800 },
  },
];

// ---- The frozen database and the servers

const sqliteUrl = (file) => `sqlite:///${file}`;

/** Today at 10:00, local time, as "YYYY-MM-DDT10:00:00". */
function todayAtTen() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T10:00:00`;
}

function seedFrozenDatabase() {
  mkdirSync(OUT, { recursive: true });
  rmSync(FROZEN_DB, { force: true });
  const now = todayAtTen();
  const seeded = spawnSync("uv", ["run", "python", "-c", FROZEN_BACKEND, now, "seed"], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: sqliteUrl(FROZEN_DB) },
    stdio: "inherit",
  });
  if (seeded.status !== 0) throw new Error("Seeding the frozen database failed.");
  writeFileSync(FROZEN_TIME, JSON.stringify({ now }, null, 2));
}

/** The moment the frozen database was seeded, seeding it first if there's none. */
function frozenMoment(reseed) {
  if (reseed || !existsSync(FROZEN_TIME)) seedFrozenDatabase();
  return JSON.parse(readFileSync(FROZEN_TIME, "utf8")).now;
}

async function reachable(url) {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
}

async function waitFor(url) {
  for (let tries = 0; tries < 240; tries += 1) {
    if (await reachable(url)) return;
    await sleep(250);
  }
  throw new Error(`${url} didn't answer within a minute. See ${SERVER_LOG}.`);
}

function start(command, args, env) {
  const log = openSync(SERVER_LOG, "a");
  // Its own process group, so stopping it stops what it started (npm starts Vite).
  return spawn(command, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: ["ignore", log, log],
    detached: true,
  });
}

async function startServers(frozen) {
  if ((await reachable(`${API}/api/health`)) || (await reachable(WEB))) {
    throw new Error("Ports 8001 and 5174 must be free. Are the end-to-end tests running?");
  }
  for (const file of [SERVING_DB, `${SERVING_DB}-journal`, `${SERVING_DB}-wal`]) {
    rmSync(file, { force: true });
  }
  copyFileSync(FROZEN_DB, SERVING_DB);
  writeFileSync(SERVER_LOG, "");
  const servers = [
    start("uv", ["run", "python", "-c", FROZEN_BACKEND, frozen, "api"], {
      DATABASE_URL: sqliteUrl(SERVING_DB),
    }),
    start("npm", ["run", "dev", "--workspace", "frontend"], {
      ACCOUNTABLE_WEB_PORT: "5174",
      ACCOUNTABLE_API_PORT: "8001",
    }),
  ];
  await waitFor(`${API}/api/health`);
  await waitFor(WEB);
  return servers;
}

function stopServers(servers) {
  for (const server of servers) {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      // Already stopped.
    }
  }
}

// ---- Capturing

// Without the GPU, Chrome draws anti-aliased edges (rounded corners, chart shapes) the same way
// every time, so two captures of the same page match exactly.
const launchChrome = () => chromium.launch({ channel: "chrome", args: ["--disable-gpu"] });

async function recordPath([kind, name]) {
  const records = await (await fetch(`${API}/api/${kind}`)).json();
  return `/${kind}/${records.find((record) => record.name === name).id}`;
}

/** Waits for the data, the fonts and two frames, so nothing is still loading or drawing. */
async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

/** Runs in the page: the area the toggle may change, in page pixels, or null. */
function measureArea(kind) {
  const boxes = [];
  const toggle = document.querySelector('main [aria-label^="Switch to"]');
  if (toggle) boxes.push(toggle.getBoundingClientRect());
  const header = document.querySelector("main header");
  const rightHand = header ? [...header.children].slice(1) : [];
  if (kind === "header" && rightHand.length) {
    const row = header.getBoundingClientRect();
    const left = Math.min(...rightHand.map((child) => child.getBoundingClientRect().left));
    boxes.push({
      left,
      top: row.top,
      right: document.documentElement.clientWidth,
      bottom: row.bottom,
    });
  }
  if (!boxes.length) return null;
  const x = Math.floor(Math.min(...boxes.map((box) => box.left)));
  const y = Math.floor(Math.min(...boxes.map((box) => box.top)) + window.scrollY);
  const right = Math.ceil(Math.max(...boxes.map((box) => box.right)));
  const bottom = Math.ceil(Math.max(...boxes.map((box) => box.bottom)) + window.scrollY);
  return { x, y, width: right - x, height: bottom - y };
}

async function captureScreen(context, screen, dir) {
  const page = await context.newPage();
  await page.setViewportSize(screen.viewport ?? VIEWPORT);
  const address = screen.path ?? (await recordPath(screen.record));
  await page.goto(`${WEB}${address}`);
  const ready = screen.ready ? [screen.ready(page)].flat() : [heading(screen.record[1])(page)];
  for (const locator of ready) await locator.waitFor();
  if (screen.act) await screen.act(page);
  // Away from anything with a hover style.
  await page.mouse.move(1, 1);
  await settle(page);
  const area = await page.evaluate(measureArea, screen.area ?? "header");
  await page.screenshot({
    path: path.join(dir, `${screen.name}.png`),
    fullPage: true,
    animations: "disabled",
  });
  await page.close();
  return area;
}

async function capture(name, { mode, reseed }) {
  const frozen = frozenMoment(reseed);
  const dir = path.join(OUT, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const servers = await startServers(frozen);
  const browser = await launchChrome();
  try {
    const context = await browser.newContext({ viewport: VIEWPORT });
    await context.clock.setFixedTime(new Date(frozen));
    if (mode === "dark") {
      await context.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
    }
    const areas = {};
    for (const screen of SCREENS) {
      areas[screen.name] = await captureScreen(context, screen, dir);
      console.log(`captured ${screen.name}`);
    }
    writeFileSync(path.join(dir, "areas.json"), JSON.stringify(areas, null, 2));
    writeFileSync(path.join(dir, "capture.json"), JSON.stringify({ mode, frozen }, null, 2));
  } finally {
    await browser.close();
    stopServers(servers);
  }
  console.log(`Saved ${SCREENS.length} screens in ${dir}, at ${frozen}, in ${mode} mode.`);
}

// ---- Comparing

/** The smallest box holding every area given, or null if there are none. */
function union(...areas) {
  const present = areas.filter(Boolean);
  if (!present.length) return null;
  const x = Math.min(...present.map((a) => a.x));
  const y = Math.min(...present.map((a) => a.y));
  const right = Math.max(...present.map((a) => a.x + a.width));
  const bottom = Math.max(...present.map((a) => a.y + a.height));
  return { x, y, width: right - x, height: bottom - y };
}

/** Runs in Chrome: decodes both PNGs, marks each pixel that differs, and counts them. */
async function diffInPage({ before, after, allowed }) {
  const RED = 0xff0000ff;
  const ORANGE = 0xff00a0ff;

  async function decode(base64) {
    const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
    const bitmap = await createImageBitmap(blob, {
      colorSpaceConversion: "none",
      premultiplyAlpha: "none",
    });
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
    context.drawImage(bitmap, 0, 0);
    const image = context.getImageData(0, 0, bitmap.width, bitmap.height);
    return { width: image.width, height: image.height, pixels: new Uint32Array(image.data.buffer) };
  }

  const read = (image, x, y) =>
    x < image.width && y < image.height ? image.pixels[y * image.width + x] : -1;

  const isAllowed = (x, y) =>
    allowed !== null &&
    x >= allowed.x &&
    x < allowed.x + allowed.width &&
    y >= allowed.y &&
    y < allowed.y + allowed.height;

  /** The pixel greyed and paled, so the marks stand out. */
  function faded(value) {
    const grey =
      (0.3 * (value & 0xff) + 0.59 * ((value >> 8) & 0xff) + 0.11 * ((value >> 16) & 0xff)) / 3;
    const level = Math.round(170 + grey);
    return (0xff000000 | (level << 16) | (level << 8) | level) >>> 0;
  }

  async function toBase64(canvas) {
    const bytes = new Uint8Array(
      await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer(),
    );
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }

  const [a, b] = await Promise.all([decode(before), decode(after)]);
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  const marked = new ImageData(width, height);
  const out = new Uint32Array(marked.data.buffer);
  const result = {
    sizes: [`${a.width}×${a.height}`, `${b.width}×${b.height}`],
    outside: 0,
    inside: 0,
    box: null,
  };
  const grow = (box, x, y) => ({
    left: Math.min(box?.left ?? x, x),
    top: Math.min(box?.top ?? y, y),
    right: Math.max(box?.right ?? x, x),
    bottom: Math.max(box?.bottom ?? y, y),
  });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = read(b, x, y);
      if (read(a, x, y) === pixel) {
        out[y * width + x] = faded(pixel);
      } else if (isAllowed(x, y)) {
        result.inside += 1;
        out[y * width + x] = ORANGE;
      } else {
        result.outside += 1;
        out[y * width + x] = RED;
        result.box = grow(result.box, x, y);
      }
    }
  }
  if (!result.outside && !result.inside) return result;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  context.putImageData(marked, 0, 0);
  if (allowed) {
    context.strokeStyle = "#2563eb";
    context.strokeRect(allowed.x - 0.5, allowed.y - 0.5, allowed.width + 1, allowed.height + 1);
  }
  return { ...result, png: await toBase64(canvas) };
}

function readCapture(name) {
  const dir = path.join(OUT, name);
  if (!existsSync(path.join(dir, "areas.json"))) throw new Error(`There's no capture in ${dir}.`);
  return { dir, areas: JSON.parse(readFileSync(path.join(dir, "areas.json"), "utf8")) };
}

function describe(name, result, allowed) {
  const where = result.box
    ? ` at x ${result.box.left}–${result.box.right}, y ${result.box.top}–${result.box.bottom}`
    : "";
  const inside = allowed ? `, ${result.inside} inside the allowed area` : "";
  const sizes =
    result.sizes[0] === result.sizes[1] ? result.sizes[0] : result.sizes.join(" against ");
  return `${result.outside ? "DIFFERS" : "matches"}  ${name} (${sizes}): ${result.outside} pixels differ outside the allowed area${where}${inside}`;
}

async function compare(beforeName, afterName, { strict }) {
  const before = readCapture(beforeName);
  const after = readCapture(afterName);
  const diffDir = path.join(OUT, `diff-${beforeName}-${afterName}`);
  rmSync(diffDir, { recursive: true, force: true });
  mkdirSync(diffDir, { recursive: true });
  const browser = await launchChrome();
  const report = {};
  try {
    const page = await browser.newPage();
    for (const name of Object.keys(before.areas)) {
      const allowed = strict ? null : union(before.areas[name], after.areas[name]);
      const png = (capture) =>
        readFileSync(path.join(capture.dir, `${name}.png`)).toString("base64");
      const { png: marked, ...result } = await page.evaluate(diffInPage, {
        before: png(before),
        after: png(after),
        allowed,
      });
      if (marked) writeFileSync(path.join(diffDir, `${name}.png`), Buffer.from(marked, "base64"));
      report[name] = { ...result, allowed };
      console.log(describe(name, result, allowed));
    }
  } finally {
    await browser.close();
  }
  writeFileSync(path.join(diffDir, "report.json"), JSON.stringify(report, null, 2));
  const differing = Object.values(report).filter((result) => result.outside > 0).length;
  console.log(
    differing
      ? `\n${differing} screens differ outside the allowed area. Marked images are in ${diffDir}.`
      : `\nEvery screen matches${strict ? ", with no area allowed" : " outside the allowed area"}.`,
  );
  process.exitCode = differing ? 1 : 0;
}

// ---- The command line

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    mode: { type: "string", default: "light" },
    reseed: { type: "boolean", default: false },
    strict: { type: "boolean", default: false },
  },
});
const [command, ...names] = positionals;
if (command === "capture" && names.length === 1) {
  await capture(names[0], values);
} else if (command === "compare" && names.length === 2) {
  await compare(names[0], names[1], values);
} else {
  console.log(
    "Usage: node docs/changes/dark-mode/screens.mjs capture <name> [--mode dark] [--reseed]\n" +
      "       node docs/changes/dark-mode/screens.mjs compare <before> <after> [--strict]",
  );
  process.exitCode = 2;
}
