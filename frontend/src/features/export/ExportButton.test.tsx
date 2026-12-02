import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { fileReply, Reply, stubApi } from "../../test/api";
import { renderWithProviders } from "../../test/render";
import { captureSavedFiles } from "../../test/savedFiles";
import type { TableHandle } from "../../ui/DataTable";
import { ExportButton } from "./ExportButton";

function setup(shownIds: string[]) {
  const table = createRef<TableHandle>();
  (table as { current: TableHandle | null }).current = { shownIds: () => shownIds };
  renderWithProviders(
    <ExportButton kind="contacts" noun={["contact", "contacts"]} table={table} disabled={false} />,
  );
  return userEvent.setup();
}

const exportContacts = (reply: () => Response | Reply | Promise<Response>) => ({
  "POST /export/contacts": reply,
});

describe("ExportButton", () => {
  it("posts the ids the table shows, in order, and saves the file (spec E1, E6)", async () => {
    const saved = captureSavedFiles();
    const requests = stubApi(
      exportContacts(() => fileReply("ID\r\n", "accountable-contacts-2026-12-02.csv")),
    );
    const user = setup(["3", "1", "2"]);

    await user.click(screen.getByRole("button", { name: "Export" }));

    expect(await screen.findByText("Exported 3 contacts")).toBeVisible();
    expect(requests).toEqual([
      { method: "POST", path: "/export/contacts", body: { ids: [3, 1, 2] } },
    ]);
    expect(saved).toEqual(["accountable-contacts-2026-12-02.csv"]);
  });

  it("says 'Exported 1 contact' for one", async () => {
    captureSavedFiles();
    stubApi(exportContacts(() => fileReply("ID\r\n", "x.csv")));
    const user = setup(["7"]);
    await user.click(screen.getByRole("button", { name: "Export" }));
    expect(await screen.findByText("Exported 1 contact")).toBeVisible();
  });

  it("reads Exporting and can't be pressed again until the file arrives", async () => {
    captureSavedFiles();
    let arrive = () => {};
    stubApi(
      exportContacts(
        () =>
          new Promise<Response>((resolve) => {
            arrive = () => resolve(fileReply("ID\r\n", "x.csv"));
          }),
      ),
    );
    const user = setup(["1"]);
    await user.click(screen.getByRole("button", { name: "Export" }));

    const busy = await screen.findByRole("button", { name: "Exporting" });
    expect(busy).toBeDisabled();

    arrive();
    expect(await screen.findByRole("button", { name: "Export" })).toBeEnabled();
  });

  it("shows an error toast with the reason and saves nothing when it fails", async () => {
    const saved = captureSavedFiles();
    stubApi(exportContacts(() => new Reply(500, { detail: "Couldn't write the file." })));
    const user = setup(["1"]);

    await user.click(screen.getByRole("button", { name: "Export" }));

    expect(await screen.findByText("Couldn't write the file.")).toBeVisible();
    await waitFor(() => expect(screen.getByRole("button", { name: "Export" })).toBeEnabled());
    expect(saved).toEqual([]);
  });
});
