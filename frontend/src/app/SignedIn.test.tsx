import { useQuery } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { get } from "../lib/api";
import { setTeamTimeZone, todayISO } from "../lib/dates";
import { session } from "../lib/session";
import { stubApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import { SignedIn } from "./SignedIn";

/** A page that shows a record it loaded. */
function Page() {
  const deal = useQuery({
    queryKey: ["deals", 3],
    queryFn: () => get<{ name: string }>("/deals/3"),
  });
  return <p>{deal.data?.name ?? "Loading"}</p>;
}

function stubTheApi(timeZone: string | null = null) {
  return stubApi({
    "POST /_stand-in/sign-in": { access_token: "stand-in-token" },
    "GET /me": {
      id: 1,
      name: "Alex Morgan",
      email: "alex.morgan@example.com",
      initials: "AM",
      time_zone: timeZone,
    },
    "GET /deals/3": { name: "Warehouse rollout" },
  });
}

afterEach(async () => {
  await session.signOut();
  setTeamTimeZone(null);
});

describe("the gate (spec U1)", () => {
  it("shows the sign-in screen until someone signs in, then the page asked for", async () => {
    stubTheApi();
    const user = userEvent.setup();
    renderWithProviders(
      <SignedIn>
        <Page />
      </SignedIn>,
    );
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(screen.queryByText("Warehouse rollout")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Sign in as Alex Morgan" }));
    expect(await screen.findByText("Warehouse rollout")).toBeVisible();
  });

  it("says when the session has ended (spec U3)", async () => {
    stubTheApi();
    await session.signInAsStandIn();
    renderWithProviders(
      <SignedIn>
        <Page />
      </SignedIn>,
    );
    expect(await screen.findByText("Warehouse rollout")).toBeVisible();
    act(() => session.endSession());
    expect(await screen.findByText("Your session has ended. Sign in again.")).toBeVisible();
  });

  it("clears the records held in memory on sign-out (spec U4, 3.4)", async () => {
    stubTheApi();
    await session.signInAsStandIn();
    const { queryClient } = renderWithProviders(
      <SignedIn>
        <Page />
      </SignedIn>,
    );
    expect(await screen.findByText("Warehouse rollout")).toBeVisible();
    expect(queryClient.getQueryData(["deals", 3])).toBeDefined();

    await act(() => session.signOut());
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(queryClient.getQueryData(["deals", 3])).toBeUndefined();
  });

  it("loads who's signed in and sets the team's time zone (spec A11, C23)", async () => {
    const requests = stubTheApi("Pacific/Kiritimati");
    await session.signInAsStandIn();
    renderWithProviders(
      <SignedIn>
        <Page />
      </SignedIn>,
    );
    expect(await screen.findByText("Warehouse rollout")).toBeVisible();
    expect(requests.map((r) => r.path)).toContain("/me");
    // Kiritimati is 14 hours ahead of UTC, so its day is never behind any other.
    const utcToday = new Date().toISOString().slice(0, 10);
    expect(todayISO() >= utcToday).toBe(true);
  });
});
