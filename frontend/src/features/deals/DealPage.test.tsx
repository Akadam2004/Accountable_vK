import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import {
  call,
  grace,
  moved,
  northwind,
  pinToday,
  renewal,
  rollout,
  rolloutDetail,
} from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { DealPage } from "./DealPage";

let requests: Request[];

const renewalDetail = { ...renewal, organization: null, contact: null };

beforeEach(() => {
  pinToday();
  requests = stubApi({
    "GET /deals/3": rolloutDetail,
    "GET /deals/4": renewalDetail,
    "GET /deals": [rollout, renewal],
    "GET /contacts": [grace],
    "GET /organizations": [northwind],
    "GET /activities?deal_id=3": [moved, call],
    "GET /activities?deal_id=4": [],
    "POST /activities": (body) => ({ ...call, id: 50, ...(body as object) }),
    "GET /deals/3/delete-impact": { stage_changes: 1 },
    "DELETE /deals/3?version=1": undefined,
  });
});

function openPage(id: number) {
  renderWithProviders(
    <Routes>
      <Route path="/deals" element={<h1>All deals</h1>} />
      <Route path="/deals/:id" element={<DealPage />} />
    </Routes>,
    { route: `/deals/${id}` },
  );
  return userEvent.setup();
}

const detail = (term: string) => screen.getByText(term, { selector: "dt" }).nextElementSibling;

describe("DealPage", () => {
  it("shows the details, with expected revenue and the expected close", async () => {
    openPage(3);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Warehouse rollout" }),
    ).toBeVisible();
    expect(detail("Value")).toHaveTextContent("$48,500");
    expect(detail("Expected revenue")).toHaveTextContent("$24,250");
    expect(detail("Expected close")).toHaveTextContent("15 Dec 2026");
    expect(within(detail("Main contact") as HTMLElement).getByRole("link")).toHaveAttribute(
      "href",
      "/contacts/7",
    );
  });

  it("calls the date Closed on once won, and says what's not linked", async () => {
    openPage(4);
    expect(await screen.findByRole("heading", { level: 1, name: "Annual renewal" })).toBeVisible();
    expect(detail("Closed on")).toHaveTextContent("2 Nov 2026");
    expect(screen.getByText("No organization")).toBeVisible();
    expect(screen.getByText("No main contact")).toBeVisible();
  });

  it("shows the stage changes on the timeline, linking other entries to their contact", async () => {
    openPage(3);
    const entries = await screen.findAllByTestId("timeline-entry");
    expect(entries).toHaveLength(2);
    expect(within(entries[0]).getByRole("link", { name: "Grace Liu" })).toBeVisible();
    expect(within(entries[1]).getByText("Moved from Qualified to Proposal")).toBeVisible();
    expect(within(entries[1]).queryByRole("button", { name: /^Edit/ })).toBeNull();
  });

  it("logs an activity linked to the deal and its main contact", async () => {
    const user = openPage(3);
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    const form = screen.getByRole("form", { name: "Log activity" });
    expect(within(form).getByLabelText("Deal")).toHaveValue("3");
    expect(within(form).getByLabelText("Contact")).toHaveValue("7");
    await user.selectOptions(within(form).getByLabelText("Contact"), "No contact");
    await user.selectOptions(within(form).getByLabelText("Deal"), "No deal");
    await user.type(within(form).getByLabelText(/Description/), "Chased the signature");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));
    expect(within(form).getByText("Link the activity to a contact, a deal or both.")).toBeVisible();

    await user.selectOptions(within(form).getByLabelText("Deal"), "Warehouse rollout");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Activity logged")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      body: { type: "call", deal_id: 3, contact_id: null },
    });
  });

  it("edits the deal", async () => {
    const user = openPage(3);
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeVisible();
  });

  it("goes back to the list once deleted", async () => {
    const user = openPage(3);
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Warehouse rollout?" });
    expect(await within(dialog).findByText("Its 1 stage change will be deleted.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    expect(await screen.findByRole("heading", { name: "All deals" })).toBeVisible();
    expect(screen.getByText("Deal deleted")).toBeInTheDocument();
  });

  it("ends the details with who added it (spec R5)", async () => {
    openPage(3);
    const details = await screen.findByRole("region", { name: "Details" });
    expect(within(details).getByText("Added by Alex Morgan, 10 Jan 2026")).toBeInTheDocument();
  });

  it("keeps the edit form open when someone else deletes the deal, then says it's gone (spec 2.1h)", async () => {
    const user = openPage(3);
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const form = screen.getByRole("dialog", { name: "Edit deal" });
    stubApi({
      "GET /deals/3": new Reply(404, { detail: "That deal doesn't exist." }),
      "PATCH /deals/3": new Reply(404, { detail: "That deal doesn't exist." }),
      "GET /deals": [renewal],
      "GET /contacts": [grace],
      "GET /organizations": [northwind],
      "GET /activities?deal_id=3": [],
    });
    await user.click(within(form).getByRole("button", { name: "Save deal" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent("This deal has been deleted.");

    await user.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("heading", { name: "That deal doesn't exist." })).toBeVisible();
  });

  it("says when the deal doesn't exist, or can't be loaded", async () => {
    const { unmount } = renderWithProviders(
      <Routes>
        <Route path="/deals/:id" element={<DealPage />} />
      </Routes>,
      { route: "/deals/99" },
    );
    expect(await screen.findByRole("heading", { name: "That deal doesn't exist." })).toBeVisible();
    unmount();

    stubApi({ "GET /deals/3": new Reply(400, { detail: "That didn't work." }) });
    openPage(3);
    expect(await screen.findByRole("heading", { name: "That didn't work." })).toBeVisible();
  });
});
