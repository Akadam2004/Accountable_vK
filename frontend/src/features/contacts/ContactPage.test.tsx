import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import {
  call,
  grace,
  graceDetail,
  northwind,
  note,
  pinToday,
  rollout,
  sam,
} from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { ContactPage } from "./ContactPage";

let requests: Request[];

beforeEach(() => {
  pinToday();
  requests = stubApi({
    "GET /contacts/7": graceDetail,
    "GET /contacts/8": { ...sam, organization: null, deals: [] },
    "GET /contacts": [grace, sam],
    "GET /deals": [rollout],
    "GET /organizations": [northwind],
    "GET /activities?contact_id=7": [note, call],
    "GET /activities?contact_id=8": [],
    "POST /activities": (body) => ({ ...note, id: 40, ...(body as object) }),
    "PATCH /activities/11": (body) => ({ ...call, ...(body as object) }),
    "PATCH /activities/12": (body) => ({ ...note, ...(body as object) }),
    "GET /activities/12/delete-impact": {},
    "DELETE /activities/12?version=1": undefined,
    "GET /contacts/7/delete-impact": { activities_deleted: 2 },
    "DELETE /contacts/7?version=1": undefined,
  });
});

function openPage(id: number) {
  renderWithProviders(
    <Routes>
      <Route path="/contacts" element={<h1>All contacts</h1>} />
      <Route path="/contacts/:id" element={<ContactPage />} />
    </Routes>,
    { route: `/contacts/${id}` },
  );
  return userEvent.setup();
}

const timeline = () => screen.getByRole("list", { name: "Timeline" });

describe("ContactPage", () => {
  it("ends the details with who added it, and nothing about a change it hasn't had (spec R5)", async () => {
    openPage(7);
    const details = await screen.findByRole("region", { name: "Details" });
    expect(within(details).getByText("Added by Alex Morgan, 10 Jan 2026")).toBeInTheDocument();
    expect(within(details).queryByText(/Last changed/)).toBeNull();
  });

  it("shows the details, the deals and the timeline", async () => {
    openPage(7);
    expect(await screen.findByRole("heading", { level: 1, name: "Grace Liu" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Northwind Ltd" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(screen.getByRole("link", { name: "grace.liu@northwind.com" })).toHaveAttribute(
      "href",
      "mailto:grace.liu@northwind.com",
    );
    expect(screen.getByRole("link", { name: "Warehouse rollout" })).toHaveAttribute(
      "href",
      "/deals/3",
    );
    const entries = await within(
      await screen.findByRole("list", { name: "Timeline" }),
    ).findAllByTestId("timeline-entry");
    expect(entries.map((e) => e.querySelector(".timeline__text")?.textContent)).toEqual([
      "Call Grace about the quote",
      "Prefers email to calls",
    ]);
  });

  it("says what a contact doesn't have", async () => {
    openPage(8);
    expect(await screen.findByRole("heading", { level: 1, name: "Sam Okafor" })).toBeVisible();
    expect(screen.getByText("No organization")).toBeVisible();
    expect(screen.getAllByText("None")).toHaveLength(3);
    expect(screen.getByText("Not the main contact for any deal.")).toBeVisible();
    expect(await screen.findByText("No activity yet. Log a call, email or note.")).toBeVisible();
  });

  it("logs an activity linked to the contact", async () => {
    const user = openPage(7);
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    const form = screen.getByRole("form", { name: "Log activity" });
    expect(within(form).getByLabelText("Contact")).toHaveValue("7");
    await user.click(within(form).getByRole("radio", { name: "Email" }));
    await user.type(within(form).getByLabelText(/Description/), "Sent the revised quote");
    await user.click(within(form).getByRole("button", { name: "Log activity" }));

    expect(await screen.findByText("Activity logged")).toBeInTheDocument();
    expect(screen.queryByRole("form")).toBeNull();
    expect(changes(requests)[0]).toMatchObject({
      method: "POST",
      path: "/activities",
      body: {
        type: "email",
        description: "Sent the revised quote",
        occurred_at: "2026-11-30T10:00",
        contact_id: 7,
        deal_id: null,
      },
    });
  });

  it("edits an activity in place", async () => {
    const user = openPage(7);
    await user.click(
      await screen.findByRole("button", { name: "Edit note: Prefers email to calls" }),
    );
    expect(screen.getByRole("heading", { name: "Edit note" })).toBeVisible();
    const form = screen.getByRole("form", { name: "Edit activity" });
    expect(within(form).getByLabelText(/^Date/)).toHaveValue("2026-11-20T15:00");
    await user.type(within(form).getByLabelText("Follow-up date"), "2026-12-04");
    await user.click(within(form).getByRole("button", { name: "Save activity" }));
    expect(await screen.findByText("Activity saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      method: "PATCH",
      path: "/activities/12",
      body: { type: "note", follow_up_date: "2026-12-04", contact_id: 7 },
    });
  });

  it("cancels logging an activity", async () => {
    const user = openPage(7);
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form")).toBeNull();
    expect(screen.getByRole("button", { name: "Log activity" })).toBeVisible();
  });

  it("ticks a follow-up done", async () => {
    const user = openPage(7);
    await user.click(
      await screen.findByRole("checkbox", { name: "Mark done: Call Grace about the quote" }),
    );
    expect(changes(requests)).toEqual([
      { method: "PATCH", path: "/activities/11", body: { done: true } },
    ]);
  });

  it("toasts when a tick can't be saved", async () => {
    stubApi({
      "GET /contacts/7": graceDetail,
      "GET /activities?contact_id=7": [call],
      "PATCH /activities/11": new Reply(500, { detail: "Couldn't save that." }),
    });
    const user = openPage(7);
    await user.click(await screen.findByRole("checkbox", { name: /^Mark done/ }));
    expect(await screen.findByText("Couldn't save that.")).toBeInTheDocument();
  });

  it("deletes an activity after asking", async () => {
    const user = openPage(7);
    await user.click(
      await screen.findByRole("button", { name: "Delete note: Prefers email to calls" }),
    );
    const dialog = screen.getByRole("alertdialog", { name: "Delete this note?" });
    expect(await within(dialog).findByText("This can't be undone.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Delete activity" }));
    expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
    expect(timeline()).toBeInTheDocument();
  });

  it("edits the contact", async () => {
    const user = openPage(7);
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const panel = screen.getByRole("dialog", { name: "Edit contact" });
    expect(within(panel).getByLabelText("Status")).toHaveValue("customer");
  });

  it("goes back to the list once deleted", async () => {
    const user = openPage(7);
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Grace Liu?" });
    await within(dialog).findByText("Its 2 activities will be deleted.");
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    expect(await screen.findByRole("heading", { name: "All contacts" })).toBeVisible();
  });

  it("says when the contact doesn't exist, or can't be loaded", async () => {
    const { unmount } = renderWithProviders(
      <Routes>
        <Route path="/contacts/:id" element={<ContactPage />} />
      </Routes>,
      { route: "/contacts/99" },
    );
    expect(
      await screen.findByRole("heading", { name: "That contact doesn't exist." }),
    ).toBeVisible();
    unmount();

    stubApi({ "GET /contacts/7": new Reply(400, { detail: "That didn't work." }) });
    openPage(7);
    expect(await screen.findByRole("heading", { name: "That didn't work." })).toBeVisible();
  });

  it("says when the timeline can't be loaded", async () => {
    stubApi({
      "GET /contacts/7": graceDetail,
      "GET /activities?contact_id=7": new Reply(400, { detail: "No timeline today." }),
    });
    openPage(7);
    expect(await screen.findByText("No timeline today.")).toBeVisible();
  });
});
