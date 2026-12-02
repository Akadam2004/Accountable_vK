/** Hands the browser a file to save, as a click on a link that downloads it (spec E1, E2). */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers cancel the download if the URL goes before they've started reading it.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
