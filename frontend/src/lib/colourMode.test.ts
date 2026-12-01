import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { setDeviceDark } from "../test/device";
import { choose, currentChoice, followDevice, MODE_KEY, subscribe } from "./colourMode";

const root = document.documentElement;
const isDark = () => root.dataset.theme === "dark";

function blockStorage() {
  const blocked = () => {
    throw new DOMException("Blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
}

describe("the theme choice", () => {
  it("is System in a browser where nobody has chosen (spec M5)", () => {
    expect(currentChoice()).toBe("system");
  });

  it("keeps a Light or Dark choice stored before System existed (M5)", () => {
    localStorage.setItem(MODE_KEY, "dark");
    expect(currentChoice()).toBe("dark");
    localStorage.setItem(MODE_KEY, "light");
    expect(currentChoice()).toBe("light");
  });

  it("is System for any other stored value (3.5)", () => {
    localStorage.setItem(MODE_KEY, "sepia");
    expect(currentChoice()).toBe("system");
  });

  it("applies at once and is remembered (M1, M3)", () => {
    const told = vi.fn();
    const stop = subscribe(told);
    choose("dark");
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(MODE_KEY)).toBe("dark");
    expect(told).toHaveBeenCalledTimes(1);

    choose("light");
    expect(isDark()).toBe(false);
    expect(currentChoice()).toBe("light");
    stop();
  });

  it("on System follows the device's setting, and changes with it (M5)", () => {
    const stop = followDevice();
    setDeviceDark(true);
    choose("system");
    expect(isDark()).toBe(true);

    setDeviceDark(false);
    expect(isDark()).toBe(false);
    setDeviceDark(true);
    expect(isDark()).toBe(true);
    stop();
  });

  it("on Light or Dark ignores the device's setting changing", () => {
    const stop = followDevice();
    choose("light");
    setDeviceDark(true);
    expect(isDark()).toBe(false);
    choose("dark");
    setDeviceDark(false);
    expect(isDark()).toBe(true);
    stop();
  });

  it("still works when the browser won't store it, with nothing in the console (M3)", () => {
    const error = vi.spyOn(console, "error");
    const warn = vi.spyOn(console, "warn");
    blockStorage();
    expect(currentChoice()).toBe("system");
    choose("dark");
    expect(isDark()).toBe(true);
    expect(currentChoice()).toBe("dark");
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});

const THEME_SCRIPT = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "public", "theme.js"),
  "utf8",
);

/** Runs public/theme.js as the page does, before anything draws. */
const runThemeScript = () => new Function(THEME_SCRIPT)();

describe("public/theme.js, which sets the mode before the page draws (3.5)", () => {
  it.each([
    [null, false, false],
    [null, true, true],
    ["system", true, true],
    ["light", true, false],
    ["dark", false, true],
    ["sepia", true, true],
  ])("with %s stored, on a device that's dark: %s, opens dark: %s", (stored, deviceDark, dark) => {
    if (stored) localStorage.setItem(MODE_KEY, stored);
    setDeviceDark(deviceDark);
    runThemeScript();
    expect(isDark()).toBe(dark);
  });

  it("follows the device when storage can't be read", () => {
    blockStorage();
    setDeviceDark(true);
    runThemeScript();
    expect(isDark()).toBe(true);
  });

  it("reads the same key as the app", () => {
    expect(THEME_SCRIPT).toContain(`"${MODE_KEY}"`);
  });
});
