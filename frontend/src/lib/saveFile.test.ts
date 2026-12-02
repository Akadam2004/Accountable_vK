import { describe, expect, it, vi } from "vitest";
import { saveFile } from "./saveFile";

describe("saveFile", () => {
  it("clicks a link that downloads the file under its name, then cleans up", () => {
    const blob = new Blob(["a,b"]);
    const createObjectURL = vi.fn(() => "blob:the-file");
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    const clicked: { link?: HTMLAnchorElement; inPage?: boolean } = {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.link = this;
      clicked.inPage = document.body.contains(this);
    });

    vi.useFakeTimers();
    saveFile(blob, "accountable-contacts-2026-12-02.csv");

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked.link?.getAttribute("href")).toBe("blob:the-file");
    expect(clicked.link?.download).toBe("accountable-contacts-2026-12-02.csv");
    expect(clicked.inPage).toBe(true);
    expect(document.body.contains(clicked.link!)).toBe(false);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:the-file");
  });
});
