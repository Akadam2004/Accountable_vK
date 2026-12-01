import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RecordHistory, type Recorded } from "./RecordHistory";

const added: Recorded = {
  created_at: "2026-03-12T09:30:00",
  updated_at: "2026-03-12T09:30:00",
  created_by_name: "Alex Morgan",
  updated_by_name: "Alex Morgan",
  version: 1,
};

describe("who added a record and who last changed it (spec R5, 4.7)", () => {
  it("says who added it and when", () => {
    render(<RecordHistory record={added} />);
    expect(screen.getByText("Added by Alex Morgan, 12 Mar 2026")).toBeInTheDocument();
    expect(screen.queryByText(/Last changed/)).toBeNull();
  });

  it("says who last changed it once it has changed", () => {
    render(
      <RecordHistory
        record={{
          ...added,
          updated_at: "2026-11-28T15:20:00",
          updated_by_name: "Jordan Blake",
          version: 2,
        }}
      />,
    );
    expect(screen.getByText("Added by Alex Morgan, 12 Mar 2026")).toBeInTheDocument();
    expect(screen.getByText("Last changed by Jordan Blake, 28 Nov 2026")).toBeInTheDocument();
  });

  it("leaves the name out when no one is known", () => {
    render(
      <RecordHistory
        record={{
          ...added,
          created_by_name: null,
          updated_by_name: null,
          updated_at: "2026-11-28T15:20:00",
          version: 3,
        }}
      />,
    );
    expect(screen.getByText("Added 12 Mar 2026")).toBeInTheDocument();
    expect(screen.getByText("Last changed 28 Nov 2026")).toBeInTheDocument();
  });
});
