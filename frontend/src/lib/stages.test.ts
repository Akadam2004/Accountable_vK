import { describe, expect, it } from "vitest";
import { DEFAULT_PROBABILITY, STAGE_COLOURS, STAGE_NAMES, STAGES, STATUS_COLOURS } from "./stages";

/** WCAG contrast ratio between two "#RRGGBB" colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(bl);
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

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

  it("use the colours in spec 4.2", () => {
    expect(STAGE_COLOURS.new.fill).toBe("#06D6A0");
    expect(STAGE_COLOURS.qualified.fill).toBe("#FFC145");
    expect(STAGE_COLOURS.proposal.fill).toBe("#F78C6B");
    expect(STAGE_COLOURS.negotiation.fill).toBe("#118AB2");
    expect(STAGE_COLOURS.won.fill).toBe("#073B4C");
    expect(STAGE_COLOURS.lost.fill).toBe("#9DB0B6");
    expect(STAGE_COLOURS.new.text).toBe("#037A5C");
    expect(STAGE_COLOURS.qualified.text).toBe("#8A5D00");
    expect(STAGE_COLOURS.proposal.text).toBe("#B04A2C");
    expect(STAGE_COLOURS.negotiation.text).toBe("#0E7396");
    expect(STAGE_COLOURS.new.tint).toBe("#CDF7EC");
    expect(STAGE_COLOURS.negotiation.tint).toBe("#CFE8F0");
  });

  it("keep Raspberry for alerts only", () => {
    const all = STAGES.flatMap((s) => Object.values(STAGE_COLOURS[s]));
    expect(all).not.toContain("#EF476F");
  });

  it("Won uses white text and New uses Midnight", () => {
    expect(STAGE_COLOURS.won.pillText).toBe("#FFFFFF");
    expect(STAGE_COLOURS.new.pillText).toBe("#073B4C");
  });

  it("give every pill text that passes WCAG AA", () => {
    for (const stage of STAGES) {
      const { pill, pillText } = STAGE_COLOURS[stage];
      expect(contrast(pill, pillText), stage).toBeGreaterThanOrEqual(4.5);
    }
    for (const { background, color } of Object.values(STATUS_COLOURS)) {
      expect(contrast(background, color)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("give every text shade 4.5:1 on white", () => {
    for (const stage of STAGES) {
      expect(contrast(STAGE_COLOURS[stage].text, "#FFFFFF"), stage).toBeGreaterThanOrEqual(4.5);
    }
  });
});
