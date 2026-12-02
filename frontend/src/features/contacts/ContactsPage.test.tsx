import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, fileReply, Reply, stubApi, type Request } from "../../test/api";
import { grace, harbor, northwind, sam } from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { captureSavedFiles } from "../../test/savedFiles";
import { ContactsPage } from "./ContactsPage";

let requests: Request[];

beforeEach(() => {
  requests = stubApi({
    "GET /contacts": [grace, sam],
    "GET /organizations": [northwind, harbor],
    "POST /export/contacts": () => fileReply("ID\r\n", "accountable-contacts-2026-11-30.csv"),
    "POST /contacts": (body) => ({ ...sam, id: 30, ...(body as object) }),
    "PATCH /contacts/8": (body) => ({ ...sam, ...(body as object) }),
    "GET /contacts/7/delete-impact": { activities_deleted: 2, activities_kept: 1, deals: 1 },
    "DELETE /contacts/7?version=1": undefined,
  });
});

async function setup(route = "/contacts") {
  const user = userEvent.setup();
  renderWithProviders(<ContactsPage />, { route });
  await screen.findByRole("table", { name: "Contacts" });
  return user;
}

const names = () => screen.queryAllByRole("link").map((link) => link.textContent);

describe("ContactsPage", () => {
  it("lists contacts, with their organization or none", async () => {
    await setup();
    const sams = screen.getByRole("link", { name: "Sam Okafor" }).closest("tr")!;
    expect(within(sams).getByText("No organization")).toBeVisible();
    expect(within(sams).getByText("Lead")).toBeVisible();
    const graces = screen.getByRole("link", { name: "Grace Liu" }).closest("tr")!;
    expect(within(graces).getByText("Northwind Ltd")).toBeVisible();
  });

  it("has Export in the header row before Add, which exports what the table shows (spec E1)", async () => {
    const saved = captureSavedFiles();
    const user = await setup("/contacts?sort=name&dir=desc");
    const buttons = within(screen.getByRole("banner")).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Export", "Add contact"]);

    await user.click(screen.getByRole("button", { name: "Export" }));
    expect(await screen.findByText("Exported 2 contacts")).toBeVisible();
    expect(requests.at(-1)).toMatchObject({ body: { ids: [8, 7] } });

    await user.click(screen.getByRole("radio", { name: "Customer" }));
    await user.click(screen.getByRole("button", { name: "Export" }));
    expect(await screen.findByText("Exported 1 contact")).toBeVisible();
    expect(requests.at(-1)).toMatchObject({ body: { ids: [7] } });
    expect(saved).toEqual([
      "accountable-contacts-2026-11-30.csv",
      "accountable-contacts-2026-11-30.csv",
    ]);
  });

  it("keeps Export disabled until the contacts have loaded (spec E1)", async () => {
    renderWithProviders(<ContactsPage />, { route: "/contacts" });
    expect(screen.getByRole("button", { name: "Export" })).toBeDisabled();
    await screen.findByRole("table", { name: "Contacts" });
    expect(screen.getByRole("button", { name: "Export" })).toBeEnabled();
  });

  it("filters by status, saying when none match", async () => {
    const user = await setup();
    await user.click(screen.getByRole("radio", { name: "Customer" }));
    expect(names()).toEqual(["Grace Liu"]);
    await user.click(screen.getByRole("radio", { name: "Qualified" }));
    expect(screen.getByText("No contacts with this status.")).toBeVisible();
  });

  it("sorts by status, lead first", async () => {
    const user = await setup("/contacts?sort=name&dir=asc");
    expect(names()).toEqual(["Grace Liu", "Sam Okafor"]);
    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(names()).toEqual(["Sam Okafor", "Grace Liu"]);
    expect(screen.getByRole("columnheader", { name: "Status" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  });

  it("adds a contact with the status being filtered", async () => {
    const user = await setup("/contacts?status=qualified");
    await user.click(screen.getAllByRole("button", { name: "Add contact" })[0]);
    const panel = screen.getByRole("dialog", { name: "Add contact" });
    expect(within(panel).getByLabelText("Status")).toHaveValue("qualified");
    await user.type(within(panel).getByLabelText(/Name/), "Ines Moreau");
    await user.type(within(panel).getByLabelText("Email"), "ines@");
    await user.click(within(panel).getByRole("button", { name: "Save contact" }));
    expect(within(panel).getByText("Enter an email address like name@company.com.")).toBeVisible();
    expect(changes(requests)).toEqual([]);

    await user.type(within(panel).getByLabelText("Email"), "harbor.com");
    await user.selectOptions(within(panel).getByLabelText("Organization"), "Harbor Logistics");
    await user.click(within(panel).getByRole("button", { name: "Save contact" }));
    expect(await screen.findByText("Contact saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      method: "POST",
      body: {
        name: "Ines Moreau",
        email: "ines@harbor.com",
        organization_id: 2,
        status: "qualified",
        phone: null,
        job_title: null,
      },
    });
  });

  it("edits a contact, starting from what it has", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Edit Sam Okafor" }));
    const panel = screen.getByRole("dialog", { name: "Edit contact" });
    expect(within(panel).getByLabelText("Organization")).toHaveValue("");
    expect(within(panel).getByLabelText("Status")).toHaveValue("lead");
    await user.type(within(panel).getByLabelText("Job title"), "Buyer");
    await user.click(within(panel).getByRole("button", { name: "Save contact" }));
    expect(await screen.findByText("Contact saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      method: "PATCH",
      path: "/contacts/8",
      body: { job_title: "Buyer", organization_id: null },
    });
  });

  it("says what a delete removes and keeps, then deletes", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Delete Grace Liu" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Grace Liu?" });
    expect(
      await within(dialog).findByText(
        "Its 2 activities will be deleted. 1 activity also linked to a deal will be kept, with the deal. Its 1 deal will be kept, with no main contact.",
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
  });

  it("toasts when a delete fails, and keeps the dialog open", async () => {
    stubApi({
      "GET /contacts": [grace],
      "GET /contacts/7/delete-impact": {},
      "DELETE /contacts/7?version=1": new Reply(500, { detail: "The database is busy." }),
    });
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Delete Grace Liu" }));
    const dialog = screen.getByRole("alertdialog");
    expect(
      await within(dialog).findByText("Nothing else is linked to this contact."),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    expect(await screen.findByText("The database is busy.")).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeVisible();
  });

  it("says when there are no contacts, or they can't be loaded", async () => {
    stubApi({ "GET /contacts": [] });
    const { unmount } = renderWithProviders(<ContactsPage />);
    expect(await screen.findByText("No contacts yet.")).toBeVisible();
    unmount();

    stubApi({ "GET /contacts": new Reply(400, { detail: "Couldn't load contacts." }) });
    renderWithProviders(<ContactsPage />);
    expect(await screen.findByText("Couldn't load contacts.")).toBeVisible();
  });
});
