import { describe, expect, it, vi } from "vitest";
import { currentMode, MODE_KEY, setMode } from "./colourMode";

const root = document.documentElement;

describe("colour mode", () => {
  it("is light with no attribute, and dark with data-theme='dark'", () => {
    expect(currentMode()).toBe("light");
    root.dataset.theme = "dark";
    expect(currentMode()).toBe("dark");
  });

  it("sets the attribute and remembers dark", () => {
    setMode("dark");
    expect(root).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(MODE_KEY)).toBe("dark");
  });

  it("removes the attribute and remembers light", () => {
    setMode("dark");
    setMode("light");
    expect(root).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(MODE_KEY)).toBe("light");
  });

  it("still switches when the browser won't store it", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    expect(() => setMode("dark")).not.toThrow();
    expect(currentMode()).toBe("dark");
  });
});
