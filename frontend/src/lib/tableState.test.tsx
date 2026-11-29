import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { nextSort, useTableUrlState } from "./tableState";

function setup(url: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  return renderHook(() => ({ state: useTableUrlState(), location: useLocation() }), { wrapper });
}

describe("useTableUrlState", () => {
  it("reads search, sort and status from the URL", () => {
    const { result } = setup("/contacts?q=grace&sort=name&dir=desc&status=customer");
    expect(result.current.state.q).toBe("grace");
    expect(result.current.state.sort).toBe("name");
    expect(result.current.state.dir).toBe("desc");
    expect(result.current.state.status).toBe("customer");
  });

  it("has sensible defaults", () => {
    const { result } = setup("/contacts");
    expect(result.current.state).toMatchObject({ q: "", sort: null, dir: "asc", status: "all" });
  });

  it("writes search, sort and status to the URL", () => {
    const { result } = setup("/contacts");
    act(() => result.current.state.setQuery("north"));
    act(() => result.current.state.toggleSort("organization_name"));
    act(() => result.current.state.setStatus("lead"));
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get("q")).toBe("north");
    expect(params.get("sort")).toBe("organization_name");
    expect(params.get("dir")).toBe("asc");
    expect(params.get("status")).toBe("lead");

    act(() => result.current.state.setQuery(""));
    act(() => result.current.state.setStatus("all"));
    const cleared = new URLSearchParams(result.current.location.search);
    expect(cleared.has("q")).toBe(false);
    expect(cleared.has("status")).toBe(false);
  });

  it("reverses the sort when a heading is clicked twice", () => {
    const { result } = setup("/deals");
    act(() => result.current.state.toggleSort("value"));
    expect(result.current.state.dir).toBe("asc");
    act(() => result.current.state.toggleSort("value"));
    expect(result.current.state.sort).toBe("value");
    expect(result.current.state.dir).toBe("desc");
    act(() => result.current.state.toggleSort("value"));
    expect(result.current.state.dir).toBe("asc");
  });
});

describe("nextSort", () => {
  it("starts a new column ascending", () => {
    expect(nextSort({ sort: "value", dir: "desc" }, "name")).toEqual({ sort: "name", dir: "asc" });
  });
});

describe("changes made one straight after another", () => {
  it("keep each other, even before the address catches up", () => {
    const { result } = setup("/contacts");
    act(() => {
      result.current.state.setStatus("lead");
      result.current.state.setQuery("walkthrough");
      result.current.state.toggleSort("name");
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get("status")).toBe("lead");
    expect(params.get("q")).toBe("walkthrough");
    expect(params.get("sort")).toBe("name");
  });
});
