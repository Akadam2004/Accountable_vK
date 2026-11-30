import { describe, expect, it } from "vitest";
import { carriedOn, layoutFunnel } from "./funnelLayout";

const SAMPLE = [
  { stage: "new", value: 1_708_000, count: 60 },
  { stage: "qualified", value: 1_552_000, count: 48 },
  { stage: "proposal", value: 1_330_000, count: 39 },
  { stage: "negotiation", value: 1_059_000, count: 31 },
  { stage: "won", value: 664_000, count: 24 },
];
const BOX = { width: 500, top: 30, plotHeight: 180, barWidth: 44 };

describe("layoutFunnel", () => {
  it("makes bar heights proportional to value", () => {
    const { bars } = layoutFunnel(SAMPLE, BOX);
    expect(bars[0].height).toBe(180);
    for (const bar of bars) {
      expect(bar.height / 180).toBeCloseTo(bar.value / 1_708_000, 10);
    }
  });

  it("centres every bar on the middle line and spreads them edge to edge", () => {
    const { bars, middle } = layoutFunnel(SAMPLE, BOX);
    expect(middle).toBe(120);
    for (const bar of bars) expect(bar.y + bar.height / 2).toBeCloseTo(middle, 10);
    expect(bars[0].x).toBe(0);
    expect(bars.at(-1)!.x + bars.at(-1)!.width).toBe(500);
  });

  it("gives the shares carried on, as the mockup shows them", () => {
    const { bands } = layoutFunnel(SAMPLE, BOX);
    expect(bands.map((b) => Math.round(b.share!))).toEqual([91, 86, 80, 63]);
  });

  it("carries nothing on from a stage with no value", () => {
    expect(carriedOn(0, 0)).toBeNull();
    const { bars, bands } = layoutFunnel(
      [
        { stage: "new", value: 1000, count: 1 },
        { stage: "qualified", value: 0, count: 0 },
        { stage: "proposal", value: 0, count: 0 },
      ],
      BOX,
    );
    expect(bars[1].height).toBe(0);
    expect(bands.map((b) => b.share)).toEqual([0, null]);
  });

  it("draws nothing tall with no deals at all", () => {
    const { bars } = layoutFunnel(
      [
        { stage: "new", value: 0, count: 0 },
        { stage: "won", value: 0, count: 0 },
      ],
      BOX,
    );
    expect(bars.every((b) => b.height === 0)).toBe(true);
  });

  it("joins adjacent bars with bands", () => {
    const { bars, bands } = layoutFunnel(SAMPLE, BOX);
    expect(bands).toHaveLength(4);
    bands.forEach((band, i) => {
      const [topLeft, topRight, bottomRight, bottomLeft] = band.points;
      const before = bars[i];
      const after = bars[i + 1];
      expect(topLeft).toEqual([before.x + before.width, before.y]);
      expect(bottomLeft).toEqual([before.x + before.width, before.y + before.height]);
      expect(topRight).toEqual([after.x, after.y]);
      expect(bottomRight).toEqual([after.x, after.y + after.height]);
      expect([band.from, band.to]).toEqual([before.stage, after.stage]);
    });
  });
});
