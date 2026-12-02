import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import { harbor, northwind } from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { OrganizationsPage } from "./OrganizationsPage";

let requests: Request[];

beforeEach(() => {
  requests = stubApi({
    "GET /organizations": [northwind, harbor],
    "POST /organizations": (body) => ({ ...harbor, id: 9, ...(body as object) }),
    "PATCH /organizations/1": (body) => ({ ...northwind, ...(body as object) }),
    "GET /organizations/1/delete-impact": { contacts: 1, deals: 2 },
    "DELETE /organizations/1?version=2": undefined,
  });
});

async function setup() {
  const user = userEvent.setup();
  renderWithProviders(<OrganizationsPage />, { route: "/organizations" });
  const table = await screen.findByRole("table", { name: "Organizations" });
  return { user, table };
}

describe("OrganizationsPage", () => {
  it("has Export in the header row before Add (spec E1)", async () => {
    await setup();
    const buttons = within(screen.getByRole("banner")).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Export", "Add organization"]);
  });

  it("lists each organization with its figures, linking to its page", async () => {
    const { table } = await setup();
    const row = screen.getByRole("link", { name: "Northwind Ltd" }).closest("tr")!;
    expect(screen.getByRole("link", { name: "Northwind Ltd" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(within(row).getByText("$48,500")).toBeInTheDocument();
    expect(within(row).getByText("northwind.com")).toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("2 organizations")).toBeInTheDocument();
  });

  it("searches by name", async () => {
    const { user } = await setup();
    await user.type(screen.getByRole("searchbox", { name: "Search organizations" }), "harb");
    expect(screen.queryByRole("link", { name: "Northwind Ltd" })).toBeNull();
    expect(screen.getByText("1 of 2 organizations")).toBeInTheDocument();
  });

  it("adds an organization, offering the industries already in use", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    const panel = screen.getByRole("dialog", { name: "Add organization" });
    expect(panel.querySelector("datalist option")).toHaveAttribute("value", "Wholesale");
    await user.type(within(panel).getByLabelText(/Name/), "Pinecrest Dental");
    await user.type(within(panel).getByLabelText("Website"), "pinecrestdental.com");
    await user.click(within(panel).getByRole("button", { name: "Save organization" }));

    expect(await screen.findByText("Organization saved")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(changes(requests)).toEqual([
      {
        method: "POST",
        path: "/organizations",
        body: {
          name: "Pinecrest Dental",
          website: "pinecrestdental.com",
          industry: null,
          notes: null,
        },
      },
    ]);
  });

  it("edits an organization from its row", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Edit Northwind Ltd" }));
    const panel = screen.getByRole("dialog", { name: "Edit organization" });
    const notes = within(panel).getByLabelText("Notes");
    expect(notes).toHaveValue("Two warehouses.");
    await user.clear(notes);
    await user.click(within(panel).getByRole("button", { name: "Save organization" }));

    expect(await screen.findByText("Organization saved")).toBeInTheDocument();
    expect(changes(requests)[0]).toMatchObject({
      method: "PATCH",
      path: "/organizations/1",
      body: { name: "Northwind Ltd", notes: null },
    });
  });

  it("shows the server's message for a field it refuses", async () => {
    stubApi({
      "GET /organizations": [northwind],
      "POST /organizations": new Reply(422, {
        detail: "Enter a website like company.com.",
        errors: [{ field: "website", message: "Enter a website like company.com." }],
      }),
    });
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    const panel = screen.getByRole("dialog", { name: "Add organization" });
    await user.type(within(panel).getByLabelText(/Name/), "Pinecrest Dental");
    await user.click(within(panel).getByRole("button", { name: "Save organization" }));

    expect(await within(panel).findByText("Enter a website like company.com.")).toBeVisible();
    expect(within(panel).getByLabelText("Website")).toHaveAttribute("aria-invalid", "true");
  });

  it("says what a delete keeps, then deletes", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Delete Northwind Ltd" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Northwind Ltd?" });
    expect(
      await within(dialog).findByText(
        "Its 1 contact and 2 deals will be kept, with no organization.",
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));

    expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
    expect(changes(requests)).toEqual([
      // The version on screen (spec 2.1h).
      { method: "DELETE", path: "/organizations/1?version=2", body: undefined },
    ]);
  });

  it("says when there are no organizations yet, with a way to add one", async () => {
    stubApi({ "GET /organizations": [] });
    const user = userEvent.setup();
    renderWithProviders(<OrganizationsPage />);
    expect(await screen.findByText("No organizations yet.")).toBeVisible();
    const adds = screen.getAllByRole("button", { name: "Add organization" });
    await user.click(adds[adds.length - 1]);
    expect(screen.getByRole("dialog", { name: "Add organization" })).toBeVisible();
  });

  it("says when the list can't be loaded", async () => {
    stubApi({ "GET /organizations": new Reply(400, { detail: "Couldn't load them." }) });
    renderWithProviders(<OrganizationsPage />);
    expect(await screen.findByText("Couldn't load them.")).toBeVisible();
  });
});
