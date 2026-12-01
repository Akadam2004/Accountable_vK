import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { changes, Reply, stubApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import { DeleteRecordDialog } from "./DeleteRecordDialog";

const CHANGED =
  "Jordan Blake changed this deal after you opened it. Reload to see their changes, then make yours again.";

function setup(deleteReply: (body: unknown) => unknown) {
  let impact = { activities_deleted: 2, stage_changes: 3, activities_kept: 1 };
  const requests = stubApi({
    "GET /deals/3/delete-impact": () => impact,
    "GET /deals/3": { id: 3, version: 4 },
    "DELETE /deals/3?version=2": deleteReply,
    "DELETE /deals/3?version=4": undefined,
  });
  renderWithProviders(
    <DeleteRecordDialog
      kind="deal"
      id={3}
      name="Warehouse rollout"
      version={2}
      open
      onOpenChange={vi.fn()}
    />,
  );
  const dialog = screen.getByRole("alertdialog", { name: "Delete Warehouse rollout?" });
  return {
    requests,
    dialog,
    user: userEvent.setup(),
    nowLinked: (next: typeof impact) => (impact = next),
  };
}

describe("DeleteRecordDialog (spec 2.1h, 2.3a)", () => {
  it("sends the version on screen", async () => {
    const { requests, dialog, user } = setup(() => undefined);
    await within(dialog).findByText(/stage changes/);
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
    expect(changes(requests)).toEqual([
      { method: "DELETE", path: "/deals/3?version=2", body: undefined },
    ]);
  });

  it("says who changed the record, and Reload brings in the new version and counts", async () => {
    const { requests, dialog, user, nowLinked } = setup(() => new Reply(409, { detail: CHANGED }));
    await within(dialog).findByText(/stage changes/);
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(CHANGED);
    expect(within(dialog).getByRole("button", { name: "Delete deal" })).toBeDisabled();

    nowLinked({ activities_deleted: 5, stage_changes: 3, activities_kept: 1 });
    await user.click(within(dialog).getByRole("button", { name: "Reload" }));
    expect(await within(dialog).findByText(/5 activities/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
    expect(changes(requests).map((r) => r.path)).toEqual([
      "/deals/3?version=2",
      "/deals/3?version=4",
    ]);
  });

  it("says when someone else has deleted it", async () => {
    const { dialog, user } = setup(() => new Reply(404, { detail: "That deal doesn't exist." }));
    await within(dialog).findByText(/stage changes/);
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This deal has been deleted.",
    );
    expect(within(dialog).queryByRole("button", { name: "Reload" })).toBeNull();
  });
});
