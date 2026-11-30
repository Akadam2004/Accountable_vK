// The funnel's geometry (spec D4): one bar per stage, its height proportional to the value
// that reached the stage, joined by bands that carry the share that went on to the next.

export type FunnelInput = { stage: string; value: number; count: number };

export type FunnelBar = FunnelInput & { x: number; y: number; width: number; height: number };

export type FunnelBand = {
  from: string;
  to: string;
  /** The polygon's corners, clockwise from the top left. */
  points: [number, number][];
  /** The share of the earlier stage's value that carried on, or null with nothing to carry. */
  share: number | null;
  /** Where the share's label sits. */
  labelX: number;
  labelY: number;
};

export type FunnelLayout = { bars: FunnelBar[]; bands: FunnelBand[]; middle: number };

/** The share of `value` that reached `next`, as a percentage, or null when `value` is 0. */
export function carriedOn(value: number, next: number): number | null {
  return value > 0 ? (100 * next) / value : null;
}

/**
 * Lays the funnel out in a box `width` wide, with bars `barWidth` wide spread evenly
 * from edge to edge and centred on a middle line `plotHeight` tall from `top`.
 */
export function layoutFunnel(
  stages: FunnelInput[],
  {
    width,
    top,
    plotHeight,
    barWidth,
  }: { width: number; top: number; plotHeight: number; barWidth: number },
): FunnelLayout {
  const max = Math.max(0, ...stages.map((s) => s.value));
  const middle = top + plotHeight / 2;
  const step = stages.length > 1 ? (width - barWidth) / (stages.length - 1) : 0;

  const bars = stages.map((stage, i) => {
    const height = max > 0 ? (plotHeight * stage.value) / max : 0;
    return { ...stage, x: i * step, y: middle - height / 2, width: barWidth, height };
  });

  const bands = bars.slice(1).map((bar, i) => {
    const before = bars[i];
    const left = before.x + before.width;
    const right = bar.x;
    return {
      from: before.stage,
      to: bar.stage,
      points: [
        [left, before.y],
        [right, bar.y],
        [right, bar.y + bar.height],
        [left, before.y + before.height],
      ] as [number, number][],
      share: carriedOn(before.value, bar.value),
      labelX: (left + right) / 2,
      labelY: middle,
    };
  });

  return { bars, bands, middle };
}
