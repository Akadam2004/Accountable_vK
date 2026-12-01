import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { changes, Reply, stubApi, type Request } from "../../test/api";
import { fleet, pinToday, rollout } from "../../test/records";
import { renderWithProviders } from "../../test/render";
import { useDeals, type Deal } from "../deals/api";
import { MOVE_FAILED, useMoveDeal } from "./api";

let requests: Request[];
let saved: Deal[];

/** The deals and a button that moves the rollout to the top of Negotiation. */
function Board() {
  const deals = useDeals();
  const move = useMoveDeal();
  if (!deals.data) return null;
  return (
    <>
      <ul>
        {deals.data.map((d) => (
          <li key={d.id}>
            {d.name}: {d.stage} {d.position}
          </li>
        ))}
      </ul>
      <button onClick={() => move(rollout.id, "negotiation", 0)}>Move</button>
      <button onClick={() => move(rollout.id, "negotiation", 1)}>Move below</button>
    </>
  );
}

function setup(moveReply: (body: unknown) => unknown) {
  saved = [rollout, fleet];
  requests = stubApi({
    "GET /deals": () => saved,
    "POST /deals/3/move": moveReply,
  });
  renderWithProviders(<Board />);
  return userEvent.setup();
}

beforeEach(() => pinToday());

describe("useMoveDeal", () => {
  it("moves the card at once and saves the move", async () => {
    let finishSave: () => void = () => {};
    const user = setup(
      () =>
        new Promise((resolve) => {
          finishSave = () => {
            saved = [
              { ...rollout, stage: "negotiation", position: 0 },
              { ...fleet, position: 1 },
            ];
            resolve(saved[0]);
          };
        }),
    );
    await user.click(await screen.findByRole("button", { name: "Move" }));

    // Before the server answers, the board already shows the move.
    expect(screen.getByText("Warehouse rollout: negotiation 0")).toBeInTheDocument();
    expect(screen.getByText("Fleet tracking: negotiation 1")).toBeInTheDocument();
    // At the top of the column, so after no card (spec A4).
    expect(changes(requests)).toEqual([
      { method: "POST", path: "/deals/3/move", body: { stage: "negotiation", after_id: null } },
    ]);

    finishSave();
    expect(await screen.findByText("Warehouse rollout: negotiation 0")).toBeInTheDocument();
  });

  it("names the card it was dropped below", async () => {
    const user = setup(() => {
      saved = [{ ...rollout, stage: "negotiation", position: 1 }, fleet];
      return saved[0];
    });
    await user.click(await screen.findByRole("button", { name: "Move below" }));
    expect(await screen.findByText("Warehouse rollout: negotiation 1")).toBeInTheDocument();
    expect(changes(requests)).toEqual([
      {
        method: "POST",
        path: "/deals/3/move",
        body: { stage: "negotiation", after_id: fleet.id },
      },
    ]);
  });

  it("puts the card back and says so when the move can't be saved", async () => {
    const user = setup(() => new Reply(500, { detail: "The database is busy." }));
    await user.click(await screen.findByRole("button", { name: "Move" }));

    expect(await screen.findByText(MOVE_FAILED)).toBeInTheDocument();
    expect(screen.getByText("Warehouse rollout: proposal 0")).toBeInTheDocument();
    expect(screen.getByText("Fleet tracking: negotiation 0")).toBeInTheDocument();
  });
});
