import type { ColumnDef } from "@tanstack/react-table";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { nextSort, type SortState } from "../lib/tableState";
import { renderWithProviders } from "../test/render";
import { DataTable, type TableHandle } from "./DataTable";

type Org = { id: number; name: string; industry: string | null; open_value: number };

const ORGS: Org[] = [
  { id: 1, name: "Northwind Ltd", industry: "Wholesale", open_value: 42000 },
  { id: 2, name: "alder & Finch", industry: "Marketing", open_value: 9000 },
  { id: 3, name: "Kestrel Energy", industry: null, open_value: 150000 },
];

const COLUMNS: ColumnDef<Org, unknown>[] = [
  { accessorKey: "name", header: "Name", meta: { kind: "name", searchable: true } },
  {
    accessorKey: "industry",
    header: "Industry",
    meta: { searchable: true },
    cell: (c) => c.getValue() ?? "",
  },
  { accessorKey: "open_value", header: "Open value", meta: { kind: "number" } },
];

function Table({
  data = ORGS,
  search = "",
  onEdit = vi.fn(),
  onDelete = vi.fn(),
  handle,
}: {
  data?: Org[];
  search?: string;
  onEdit?: (o: Org) => void;
  onDelete?: (o: Org) => void;
  handle?: React.Ref<TableHandle>;
}) {
  const [sort, setSort] = useState<SortState>({ sort: null, dir: "asc" });
  return (
    <DataTable
      label="Organizations"
      data={data}
      columns={COLUMNS}
      getRowId={(o) => String(o.id)}
      getName={(o) => o.name}
      getHref={(o) => `/organizations/${o.id}`}
      search={search}
      sort={sort.sort}
      dir={sort.dir}
      onSort={(column) => setSort((current) => nextSort(current, column))}
      onEdit={onEdit}
      onDelete={onDelete}
      handle={handle}
      noun={["organization", "organizations"]}
      emptyText="No organizations yet."
    />
  );
}

const names = () =>
  within(screen.getByRole("table"))
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent);

describe("DataTable", () => {
  it("searches case-insensitively", () => {
    renderWithProviders(<Table search="NORTH" />);
    expect(names()).toEqual(["Northwind Ltd"]);
  });

  it("searches the text columns", () => {
    renderWithProviders(<Table search="market" />);
    expect(names()).toEqual(["alder & Finch"]);
  });

  it("doesn't search number columns", () => {
    renderWithProviders(<Table search="42000" />);
    expect(screen.queryAllByRole("rowheader")).toHaveLength(0);
    expect(screen.getByText("No organizations match '42000'.")).toBeInTheDocument();
  });

  it("sorts ascending, then descending, with aria-sort", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Table />);
    const heading = screen.getByRole("columnheader", { name: /Name/ });
    expect(heading).toHaveAttribute("aria-sort", "none");

    await user.click(within(heading).getByRole("button"));
    expect(heading).toHaveAttribute("aria-sort", "ascending");
    expect(names()).toEqual(["alder & Finch", "Kestrel Energy", "Northwind Ltd"]);

    await user.click(within(heading).getByRole("button"));
    expect(heading).toHaveAttribute("aria-sort", "descending");
    expect(names()).toEqual(["Northwind Ltd", "Kestrel Energy", "alder & Finch"]);
  });

  it("sorts numbers as numbers", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Table />);
    await user.click(screen.getByRole("button", { name: "Open value" }));
    expect(names()).toEqual(["alder & Finch", "Northwind Ltd", "Kestrel Energy"]);
  });

  it("keeps empty values last whichever way a column is sorted", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Table />);
    const industry = screen.getByRole("button", { name: "Industry" });

    await user.click(industry);
    expect(names()).toEqual(["alder & Finch", "Northwind Ltd", "Kestrel Energy"]);

    await user.click(industry);
    expect(names()).toEqual(["Northwind Ltd", "alder & Finch", "Kestrel Energy"]);
  });

  it("tells a page the ids of the rows it shows, in order, after a search and a sort (spec E1)", async () => {
    const user = userEvent.setup();
    const handle = createRef<TableHandle>();
    const { rerender } = renderWithProviders(<Table handle={handle} />);
    await user.click(screen.getByRole("button", { name: "Industry" }));
    // Marketing, Wholesale, then the empty one last.
    expect(handle.current?.shownIds()).toEqual(["2", "1", "3"]);
    await user.click(screen.getByRole("button", { name: "Industry" }));
    expect(handle.current?.shownIds()).toEqual(["1", "2", "3"]);

    rerender(<Table handle={handle} search="NORTH" />);
    expect(handle.current?.shownIds()).toEqual(["1"]);
    rerender(<Table handle={handle} search="zzz" />);
    expect(handle.current?.shownIds()).toEqual([]);
  });

  it("links the name to the record", () => {
    renderWithProviders(<Table />);
    expect(screen.getByRole("link", { name: "Northwind Ltd" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
  });

  it("right-aligns numbers in mono", () => {
    renderWithProviders(<Table />);
    const cell = screen.getByText("42000");
    expect(cell).toHaveClass("num", "right");
  });

  it("shows the count under the table", () => {
    renderWithProviders(<Table />);
    expect(screen.getByText("3 organizations")).toBeInTheDocument();
  });

  it("counts what the search found", () => {
    renderWithProviders(<Table search="n" />);
    expect(screen.getByText("3 of 3 organizations")).toBeInTheDocument();
  });

  it("shows the empty-state line", () => {
    renderWithProviders(<Table data={[]} />);
    expect(screen.getByText("No organizations yet.")).toBeInTheDocument();
    expect(screen.getByText("0 organizations")).toBeInTheDocument();
  });

  it("labels the row actions", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    renderWithProviders(<Table onEdit={onEdit} onDelete={onDelete} />);

    await user.click(screen.getByRole("button", { name: "Edit Northwind Ltd" }));
    expect(onEdit).toHaveBeenCalledWith(ORGS[0]);
    await user.click(screen.getByRole("button", { name: "Delete Kestrel Energy" }));
    expect(onDelete).toHaveBeenCalledWith(ORGS[2]);
  });
});
