import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import {
  call,
  grace,
  harbor,
  northwind,
  northwindDetail,
  pinToday,
  rollout,
} from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { OrganizationPage } from "./OrganizationPage";

let requests: Request[];

beforeEach(() => {
  pinToday();
  requests = stubApi({
    "GET /organizations/1": northwindDetail,
    "GET /organizations/2": { ...harbor, contacts: [], deals: [] },
    "GET /organizations": [northwind, harbor],
    "GET /contacts": [grace],
    "GET /deals": [rollout],
    "GET /activities?organization_id=1": [call],
    "GET /activities?organization_id=2": [],
    "GET /organizations/1/delete-impact": { contacts: 1, deals: 2 },
    "DELETE /organizations/1?version=2": undefined,
    "POST /contacts": (body) => ({ ...grace, id: 20, ...(body as object) }),
    "POST /deals": (body) => ({ ...rollout, id: 21, ...(body as object) }),
  });
});

function openPage(id: number) {
  renderWithProviders(
    <Routes>
      <Route path="/organizations" element={<h1>All organizations</h1>} />
      <Route path="/organizations/:id" element={<OrganizationPage />} />
    </Routes>,
    { route: `/organizations/${id}` },
  );
  return userEvent.setup();
}

describe("OrganizationPage", () => {
  it("ends the details with who added it and who last changed it (spec R5)", async () => {
    openPage(1);
    const details = await screen.findByRole("region", { name: "Details" });
    expect(within(details).getByText("Added by Alex Morgan, 10 Jan 2026")).toBeInTheDocument();
    expect(within(details).getByText("Last changed by Jordan Blake, 28 Nov 2026")).toBeVisible();
  });

  it("shows the details, its contacts and its deals", async () => {
    openPage(1);
    expect(await screen.findByRole("heading", { level: 1, name: "Northwind Ltd" })).toBeVisible();
    expect(screen.getByRole("link", { name: "northwind.com" })).toHaveAttribute(
      "href",
      "https://northwind.com",
    );
    expect(screen.getByText("Two warehouses.")).toBeVisible();
    const contacts = screen.getByRole("table", { name: "Contacts" });
    expect(within(contacts).getByRole("link", { name: "Grace Liu" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    const deals = screen.getByRole("table", { name: "Deals" });
    expect(within(deals).getByRole("link", { name: "Warehouse rollout" })).toBeVisible();
    expect(within(deals).getByText("15 Dec 2026")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Deals (2)" })).toBeVisible();
  });

  it("says None for what an organization doesn't have", async () => {
    openPage(2);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Harbor Logistics" }),
    ).toBeVisible();
    expect(screen.getAllByText("None")).toHaveLength(3);
    expect(screen.getByText("No contacts at this organization yet.")).toBeVisible();
    expect(screen.getByText("No deals with this organization yet.")).toBeVisible();
  });

  it("ends its right column with the timeline, after Deals (spec R6)", async () => {
    openPage(1);
    const timeline = await screen.findByRole("region", { name: "Timeline" });
    const deals = screen.getByRole("region", { name: "Deals (2)" });
    expect(deals.compareDocumentPosition(timeline) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const entry = await within(timeline).findByTestId("timeline-entry");
    expect(within(entry).getByRole("link", { name: "Grace Liu" })).toBeVisible();
    expect(within(entry).getByRole("link", { name: "Warehouse rollout" })).toBeVisible();
  });

  it("logs an activity from the organization with no contact or deal picked", async () => {
    const user = openPage(1);
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    const form = screen.getByRole("form", { name: "Log activity" });
    expect(within(form).getByLabelText("Contact")).toHaveValue("");
    expect(within(form).getByLabelText("Deal")).toHaveValue("");
    expect(
      within(within(form).getByLabelText("Contact")).getByRole("group", { name: "Northwind Ltd" }),
    ).toBeVisible();
  });

  it("says so when the organization has no activity", async () => {
    openPage(2);
    expect(
      await screen.findByText(
        "No activity yet. Log a call, email or note with one of its contacts or deals.",
      ),
    ).toBeVisible();
  });

  it("adds a contact who starts at this organization", async () => {
    const user = openPage(1);
    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    const panel = screen.getByRole("dialog", { name: "Add contact" });
    expect(within(panel).getByLabelText("Organization")).toHaveValue("1");
    await user.type(within(panel).getByLabelText(/Name/), "Ines Moreau");
    await user.click(within(panel).getByRole("button", { name: "Save contact" }));
    expect(await screen.findByText("Contact saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      path: "/contacts",
      body: { name: "Ines Moreau", organization_id: 1, status: "lead" },
    });
  });

  it("adds a deal that starts with this organization", async () => {
    const user = openPage(1);
    await user.click(await screen.findByRole("button", { name: "Add deal" }));
    const panel = screen.getByRole("dialog", { name: "Add deal" });
    expect(within(panel).getByLabelText("Organization")).toHaveValue("1");
    await user.type(within(panel).getByLabelText(/Name/), "Second site");
    await user.type(within(panel).getByLabelText(/Value/), "12000");
    await user.click(within(panel).getByRole("button", { name: "Save deal" }));
    expect(await screen.findByText("Deal saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      path: "/deals",
      body: { name: "Second site", value: 12000, stage: "new", organization_id: 1 },
    });
  });

  it("opens the edit form with what it has", async () => {
    const user = openPage(1);
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const panel = screen.getByRole("dialog", { name: "Edit organization" });
    expect(within(panel).getByLabelText(/Name/)).toHaveValue("Northwind Ltd");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes back to the list once deleted", async () => {
    const user = openPage(1);
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Northwind Ltd?" });
    await within(dialog).findByText(/will be kept/);
    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));
    expect(await screen.findByRole("heading", { name: "All organizations" })).toBeVisible();
    expect(screen.getByText("Organization deleted")).toBeInTheDocument();
  });

  it("says when the organization doesn't exist", async () => {
    openPage(99);
    expect(
      await screen.findByRole("heading", { name: "That organization doesn't exist." }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to organizations" })).toHaveAttribute(
      "href",
      "/organizations",
    );
  });

  it("gives the reason when it can't be loaded", async () => {
    stubApi({ "GET /organizations/1": new Reply(400, { detail: "That didn't work." }) });
    openPage(1);
    expect(await screen.findByRole("heading", { name: "That didn't work." })).toBeVisible();
  });
});
