import { vi } from "vitest";

/** jsdom lays nothing out, so the charts would measure 0 and draw nothing. */
export function giveElementsSize(width = 800, height = 300) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(height);
}
