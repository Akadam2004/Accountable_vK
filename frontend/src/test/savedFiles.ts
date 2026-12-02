import { vi } from "vitest";

/**
 * Stands in for the browser saving a file, which jsdom can't: returns the names of the files
 * saved so far, in order.
 */
export function captureSavedFiles(): string[] {
  const saved: string[] = [];
  URL.createObjectURL = vi.fn(() => "blob:saved");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
  return saved;
}
