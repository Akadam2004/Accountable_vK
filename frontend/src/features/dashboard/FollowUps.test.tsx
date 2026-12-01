import { useQuery } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import type { Activity } from "../activities/api";
import type { Dashboard } from "./api";
import { FollowUps, SHOWN_DONE_MS } from "./FollowUps";

const TODAY = "2026-11-30";

const base: Omit<Activity, "id" | "description" | "follow_up_date"> = {
  type: "call",
  occurred_at: "2026-11-20T09:00:00",
  done: false,
  contact_id: 7,
  contact_name: "Dana Whitfield",
  deal_id: 3,
  deal_name: "Annual contract",
  organization_name: "Copperline Media",
  from_stage: null,
  to_stage: null,
  created_at: "2026-11-20T09:00:00",
  updated_at: "2026-11-20T09:00:00",
  created_by_name: "Alex Morgan",
  updated_by_name: "Alex Morgan",
  version: 1,
};

const FIRST = "Call Dana about the revised quote";
const SECOND = "Send the security questionnaire";

let store: Activity[];
let failSaves: boolean;
let saved: unknown[];

beforeEach(() => {
  store = [
    { ...base, id: 1, description: FIRST, follow_up_date: "2026-11-24" },
    {
      ...base,
      id: 2,
      description: SECOND,
      follow_up_date: "2026-11-26",
      created_by_name: "Jordan Blake",
    },
    { ...base, id: 3, description: "Agree contract terms", follow_up_date: TODAY },
    { ...base, id: 4, description: "Send the proposal draft", follow_up_date: "2026-12-01" },
    { ...base, id: 5, description: "Book the onsite visit", follow_up_date: "2026-12-02" },
  ];
  failSaves = false;
  saved = [];
  // The API: PATCH /api/activities/:id saves `done`, and the dashboard lists what isn't done.
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const id = Number(/\/activities\/(\d+)/.exec(url)?.[1]);
    if (init?.method === "PATCH" && id) {
      if (failSaves)
        return new Response(JSON.stringify({ detail: "Couldn't save the follow-up." }), {
          status: 500,
        });
      saved.push(JSON.parse(String(init.body)));
      const { done } = JSON.parse(String(init.body)) as { done: boolean };
      store = store.map((a) => (a.id === id ? { ...a, done } : a));
      return Response.json(store.find((a) => a.id === id));
    }
    return new Response("{}", { status: 404 });
  });
});

afterEach(() => vi.unstubAllGlobals());

function followUps(): Dashboard["follow_ups"] {
  const open = store.filter((a) => !a.done);
  return {
    overdue: open.filter((a) => a.follow_up_date! < TODAY),
    today: open.filter((a) => a.follow_up_date === TODAY),
    upcoming: open.filter((a) => a.follow_up_date! > TODAY),
  };
}

/** The follow-ups as the dashboard shows them, refreshed like the dashboard query. */
function Harness() {
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: async () => followUps() });
  return dashboard.data ? (
    <FollowUps followUps={dashboard.data} today={TODAY} onLog={() => {}} />
  ) : null;
}

const box = (description: string) =>
  screen.queryByRole("checkbox", { name: `Mark done: ${description}` });

async function setup() {
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  renderWithProviders(<Harness />);
  await screen.findByRole("checkbox", { name: `Mark done: ${FIRST}` });
  return user;
}

/**
 * A ticked follow-up stays in view for a moment. The clock still runs, so the queries and
 * waits work as usual, but the tests jump past that moment rather than wait for it, so each
 * takes well under a second.
 */
function quickTimers() {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["setTimeout", "clearTimeout"] });
}

const pastTheMoment = () => act(() => vi.advanceTimersByTime(SHOWN_DONE_MS + 400));

beforeEach(quickTimers);

describe("FollowUps", () => {
  it("shows who added each follow-up (spec D6)", async () => {
    await setup();
    expect(box(FIRST)!.closest("li")).toHaveTextContent("Alex Morgan");
    expect(box(SECOND)!.closest("li")).toHaveTextContent("Jordan Blake");
  });

  it("marks one done without a version, since it can't undo anyone's edit (spec 2.1h)", async () => {
    const user = await setup();
    await user.click(box(FIRST)!);
    await waitFor(() => expect(box(FIRST)).toBeChecked());
    expect(saved).toEqual([{ done: true }]);
  });

  it("dates coming-up follow-ups as Tomorrow and In 2 days, and late ones by how late (spec 4.7)", async () => {
    await setup();
    const rail = screen.getByRole("complementary", { name: "Follow-ups" });
    const dates = [...rail.querySelectorAll(".follow-up__when")].map((el) => el.textContent);
    expect(dates).toEqual([
      "24 Nov, 6 days late",
      "26 Nov, 4 days late",
      "Today",
      "Tomorrow",
      "In 2 days",
    ]);
  });

  it("shows the tick once it's saved, says so with Undo, then the follow-up leaves and focus moves to the next", async () => {
    const user = await setup();
    await user.click(box(FIRST)!);

    // Saved: ticked and still in the list, with a toast.
    await waitFor(() => expect(box(FIRST)).toBeChecked());
    expect(box(FIRST)!.closest("li")).toHaveClass("follow-up--done");
    expect(store.find((a) => a.id === 1)!.done).toBe(true);
    expect(await screen.findByText(`Marked done: ${FIRST}`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    expect(box(FIRST)).toHaveFocus();

    // A moment later it has gone, and focus is on the next follow-up.
    await pastTheMoment();
    await waitFor(() => expect(box(FIRST)).toBeNull());
    expect(box(SECOND)).toHaveFocus();
  });

  it("Undo brings a follow-up back after it has gone", async () => {
    const user = await setup();
    await user.click(box(FIRST)!);
    await waitFor(() => expect(box(FIRST)).toBeChecked());
    await pastTheMoment();
    await waitFor(() => expect(box(FIRST)).toBeNull());

    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(box(FIRST)).toBeInTheDocument());
    expect(box(FIRST)).not.toBeChecked();
    expect(store.find((a) => a.id === 1)!.done).toBe(false);
  });

  it("unticking straight away keeps the follow-up, not done", async () => {
    const user = await setup();
    await user.click(box(FIRST)!);
    await waitFor(() => expect(box(FIRST)).toBeChecked());

    await user.click(box(FIRST)!);
    await waitFor(() => expect(box(FIRST)).not.toBeChecked());
    expect(store.find((a) => a.id === 1)!.done).toBe(false);
    // It stays after the moment a ticked follow-up would have left.
    await pastTheMoment();
    expect(box(FIRST)).toBeInTheDocument();
    expect(box(FIRST)).not.toBeChecked();
  });

  it("when the save fails, the follow-up stays unticked and a message says why", async () => {
    failSaves = true;
    const user = await setup();
    await user.click(box(FIRST)!);

    expect(await screen.findByText("Couldn't save the follow-up.")).toBeInTheDocument();
    expect(box(FIRST)).not.toBeChecked();
    expect(box(FIRST)).not.toHaveAttribute("aria-busy");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
});
