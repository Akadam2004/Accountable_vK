import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchBox } from "./SearchBox";

describe("SearchBox", () => {
  it("keeps every letter when the address comes back a step behind", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<SearchBox label="Search deals" value="" onChange={onChange} />);
    const box = screen.getByRole("searchbox", { name: "Search deals" });
    await user.type(box, "ne");
    expect(onChange).toHaveBeenLastCalledWith("ne");

    // The address arrives late: first "n", then "ne".
    rerender(<SearchBox label="Search deals" value="n" onChange={onChange} />);
    expect(box).toHaveValue("ne");
    await user.type(box, "g");
    rerender(<SearchBox label="Search deals" value="ne" onChange={onChange} />);
    expect(box).toHaveValue("neg");
    rerender(<SearchBox label="Search deals" value="neg" onChange={onChange} />);
    expect(box).toHaveValue("neg");
  });

  it("takes a change from elsewhere, such as Back", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SearchBox label="Search deals" value="" onChange={vi.fn()} />);
    const box = screen.getByRole("searchbox", { name: "Search deals" });
    await user.type(box, "neg");
    rerender(<SearchBox label="Search deals" value="neg" onChange={vi.fn()} />);
    rerender(<SearchBox label="Search deals" value="" onChange={vi.fn()} />);
    expect(box).toHaveValue("");
  });
});
