import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type FilterFn,
  type RowData,
  type SortingFn,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useImperativeHandle, useMemo, useRef, type ReactNode, type Ref } from "react";
import { Link } from "react-router";
import { IconButton } from "./Button";
import { EmptyState } from "./EmptyState";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** "name" links to the record; "number" is right-aligned in mono. */
    kind?: "name" | "text" | "number";
    /** Searched by the search box. Only text columns are. */
    searchable?: boolean;
  }
}

/**
 * Case-insensitive, numbers in order, empty values last in both directions. The table
 * reverses the result for a descending sort, so the empty-value answer is reversed first
 * to cancel that out. TanStack Table builds its columns once, so the direction is read
 * when sorting rather than baked into the column.
 */
function smartSort(isDescending: () => boolean): SortingFn<unknown> {
  return (a, b, id) => {
    const emptyLast = isDescending() ? -1 : 1;
    const x = a.getValue(id);
    const y = b.getValue(id);
    const xEmpty = x === null || x === undefined || x === "";
    const yEmpty = y === null || y === undefined || y === "";
    if (xEmpty || yEmpty) return xEmpty === yEmpty ? 0 : xEmpty ? emptyLast : -emptyLast;
    if (typeof x === "number" && typeof y === "number") return x - y;
    return String(x).localeCompare(String(y), "en", { sensitivity: "base", numeric: true });
  };
}

const textSearch: FilterFn<unknown> = (row, columnId, query: string) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const value = row.getValue(columnId);
  return value !== null && value !== undefined && String(value).toLowerCase().includes(needle);
};

/** What a page can ask of its table: the ids of the rows it shows now, in order (spec E1). */
export type TableHandle = { shownIds: () => string[] };

export type DataTableProps<T> = {
  /** The table's accessible name, such as "Contacts". */
  label: string;
  data: T[];
  columns: ColumnDef<T, unknown>[];
  getRowId: (row: T) => string;
  /** The record's name, for the row actions' labels: "Edit Northwind Ltd". */
  getName: (row: T) => string;
  /** Where the name column links to. */
  getHref: (row: T) => string;
  search?: string;
  sort?: string | null;
  dir?: "asc" | "desc";
  onSort?: (columnId: string) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  /** ["contact", "contacts"], for the count and the empty line. */
  noun: [string, string];
  /** The line when there are no records at all, and its add action. */
  emptyText: string;
  emptyAction?: ReactNode;
  /** A smaller table inside a record page, with no count line. */
  compact?: boolean;
  /** Lets the page ask which rows are showing, for Export. */
  handle?: Ref<TableHandle>;
};

export function DataTable<T>({
  label,
  data,
  columns,
  getRowId,
  getName,
  getHref,
  search = "",
  sort = null,
  dir = "asc",
  onSort,
  onEdit,
  onDelete,
  noun,
  emptyText,
  emptyAction,
  compact = false,
  handle,
}: DataTableProps<T>) {
  const sorting = useMemo(() => (sort ? [{ id: sort, desc: dir === "desc" }] : []), [sort, dir]);
  const descending = useRef(dir === "desc");
  descending.current = dir === "desc";
  const defaultColumn = useMemo(
    () => ({ sortingFn: smartSort(() => descending.current) as SortingFn<T> }),
    [],
  );
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table is in the tech stack, and nothing here relies on React Compiler.
  const table = useReactTable<T>({
    data,
    columns,
    getRowId,
    state: { sorting, globalFilter: search },
    defaultColumn,
    globalFilterFn: textSearch as FilterFn<T>,
    getColumnCanGlobalFilter: (column) => column.columnDef.meta?.searchable === true,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualSorting: false,
    enableSortingRemoval: false,
  });

  const rows = table.getRowModel().rows;
  useImperativeHandle(handle, () => ({ shownIds: () => rows.map((row) => row.id) }), [rows]);
  const hasActions = Boolean(onEdit || onDelete);
  const [one, many] = noun;
  const searching = search.trim() !== "";
  const count = searching
    ? `${rows.length} of ${data.length} ${data.length === 1 ? one : many}`
    : `${data.length} ${data.length === 1 ? one : many}`;

  return (
    <div className={compact ? "table-wrap table-wrap--compact" : "table-wrap"}>
      <div className="table-scroll">
        <table className="data-table" aria-label={label}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta;
                  const sorted = header.column.getIsSorted();
                  const heading = flexRender(header.column.columnDef.header, header.getContext());
                  const right = meta?.kind === "number";
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      className={right ? "right" : undefined}
                      aria-sort={
                        onSort
                          ? sorted === "asc"
                            ? "ascending"
                            : sorted === "desc"
                              ? "descending"
                              : "none"
                          : undefined
                      }
                    >
                      {onSort ? (
                        <button
                          type="button"
                          className="th-button"
                          onClick={() => onSort(header.column.id)}
                        >
                          {heading}
                          {sorted === "asc" && <ArrowUp size={13} aria-hidden="true" />}
                          {sorted === "desc" && <ArrowDown size={13} aria-hidden="true" />}
                        </button>
                      ) : (
                        heading
                      )}
                    </th>
                  );
                })}
                {hasActions && (
                  <th scope="col" className="actions-col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta;
                  const content = flexRender(cell.column.columnDef.cell, cell.getContext());
                  if (meta?.kind === "name") {
                    return (
                      <th key={cell.id} scope="row" className="name-cell">
                        <Link to={getHref(row.original)} className="record-link">
                          {content}
                        </Link>
                      </th>
                    );
                  }
                  return (
                    <td key={cell.id} className={meta?.kind === "number" ? "num right" : undefined}>
                      {content}
                    </td>
                  );
                })}
                {hasActions && (
                  <td className="row-actions">
                    {onEdit && (
                      <IconButton
                        label={`Edit ${getName(row.original)}`}
                        onClick={() => onEdit(row.original)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </IconButton>
                    )}
                    {onDelete && (
                      <IconButton
                        label={`Delete ${getName(row.original)}`}
                        className="icon-btn--danger"
                        onClick={() => onDelete(row.original)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </IconButton>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 &&
        (searching ? (
          <EmptyState>{`No ${many} match '${search.trim()}'.`}</EmptyState>
        ) : (
          <EmptyState action={emptyAction}>{emptyText}</EmptyState>
        ))}
      {!compact && <p className="table-count">{count}</p>}
    </div>
  );
}
