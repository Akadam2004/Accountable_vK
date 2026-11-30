import { describe, expect, it } from "vitest";
import { tokenName, tokensIn } from "../test/tokens";
import {
  DEFAULT_PROBABILITY,
  STAGE_COLOURS,
  STAGE_NAMES,
  STAGE_TINTS,
  STAGES,
  STATUS_COLOURS,
} from "./stages";

const ALL_COLOURS = [
  ...STAGES.flatMap((stage) => Object.values(STAGE_COLOURS[stage])),
  ...Object.values(STAGE_TINTS),
  ...Object.values(STATUS_COLOURS).flatMap((colours) => Object.values(colours)),
];

describe("stages", () => {
  it("are in pipeline order", () => {
    expect(STAGES.map((s) => STAGE_NAMES[s])).toEqual([
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
      "Lost",
    ]);
  });

  it("have the usual probabilities", () => {
    expect(STAGES.map((s) => DEFAULT_PROBABILITY[s])).toEqual([10, 25, 50, 75, 100, 0]);
  });

  it("colour every stage and status with a token tokens.css defines, so they follow the mode", () => {
    const defined = tokensIn(":root");
    for (const colour of ALL_COLOURS) {
      expect(Object.keys(defined), colour).toContain(tokenName(colour));
    }
  });

  it("keep Raspberry for alerts only", () => {
    expect(ALL_COLOURS.filter((colour) => colour.includes("raspberry"))).toEqual([]);
  });

  it("make Won --won with --on-won text, which swap in dark mode (C14)", () => {
    expect(STAGE_COLOURS.won).toEqual({
      fill: "var(--won)",
      pill: "var(--won)",
      pillText: "var(--on-won)",
    });
  });

  it("put white text only on the strong Cerulean shade: the Negotiation pill and the Lead badge", () => {
    expect(STAGE_COLOURS.negotiation.pill).toBe("var(--cerulean-strong)");
    expect(STAGE_COLOURS.negotiation.pillText).toBe("var(--on-strong)");
    expect(STATUS_COLOURS.lead).toEqual({
      background: "var(--cerulean-strong)",
      color: "var(--on-strong)",
    });
  });
});
