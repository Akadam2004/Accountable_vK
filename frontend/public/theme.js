// The remembered theme, set before the page first draws so dark mode never flashes light
// (spec 3.5, M3). A file rather than inline, so the content security policy needs no exception
// for it (3.7). It reads the choice as src/lib/colourMode.ts does: "light", "dark" or "system",
// where nothing, any other value, or storage that can't be read means System, which asks the
// device.
(function () {
  let choice = null;
  try {
    choice = localStorage.getItem("accountable-theme");
  } catch {
    // Storage can't be read, so the page follows the device.
  }
  const dark =
    choice === "dark" ||
    (choice !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  if (dark) document.documentElement.dataset.theme = "dark";
})();
