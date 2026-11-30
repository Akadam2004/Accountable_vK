import { useLayoutEffect, useRef, useState } from "react";
import { formatMoney, formatMoneyShort } from "../../lib/money";
import {
  STAGE_COLOURS,
  STAGE_NAMES,
  STAGE_TINTS,
  type OpenStage,
  type Stage,
} from "../../lib/stages";
import { Tooltip } from "../../ui/Tooltip";
import type { FunnelStage } from "./api";
import { layoutFunnel } from "./funnelLayout";

const HEIGHT = 250;
const TOP = 34;
const BOTTOM = 44;
const BAR_WIDTH = 44;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** The value of deals that reached each stage, joined by bands with the share that carried on (spec D4). */
export function Funnel({ funnel }: { funnel: FunnelStage[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const layout = layoutFunnel(funnel, {
    width,
    top: TOP,
    plotHeight: HEIGHT - TOP - BOTTOM,
    barWidth: BAR_WIDTH,
  });
  const last = layout.bars.length - 1;
  const anchor = (i: number) => (i === 0 ? "start" : i === last ? "end" : "middle");
  const textX = (i: number) => {
    const bar = layout.bars[i];
    return i === 0 ? bar.x : i === last ? bar.x + bar.width : bar.x + bar.width / 2;
  };

  return (
    <section className="panel funnel" aria-labelledby="funnel-title">
      <div className="panel__head">
        <h2 id="funnel-title">Funnel</h2>
        <span className="muted panel__note">Deals created in the last 12 months</span>
      </div>
      <div ref={ref} className="funnel__plot" data-testid="funnel">
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="group"
            aria-label="Value of the deals that reached each stage"
          >
            {layout.bands.map((band) => (
              <Tooltip
                key={`${band.from}-${band.to}`}
                content={
                  band.share === null
                    ? `Nothing reached ${STAGE_NAMES[band.from as Stage]}`
                    : `${Math.round(band.share)}% of the value in ${STAGE_NAMES[band.from as Stage]} reached ${STAGE_NAMES[band.to as Stage]}`
                }
              >
                <g
                  className="funnel__band"
                  tabIndex={0}
                  role="img"
                  aria-label={`${band.share === null ? 0 : Math.round(band.share)}% carried on from ${STAGE_NAMES[band.from as Stage]} to ${STAGE_NAMES[band.to as Stage]}`}
                >
                  <polygon
                    points={band.points.map((p) => p.join(",")).join(" ")}
                    fill={STAGE_TINTS[band.from as OpenStage]}
                  />
                  {band.share !== null && (
                    <text
                      x={band.labelX}
                      y={band.labelY + 4}
                      textAnchor="middle"
                      className="funnel__share"
                    >
                      {Math.round(band.share)}%
                    </text>
                  )}
                </g>
              </Tooltip>
            ))}
            {layout.bars.map((bar, i) => (
              <g key={bar.stage}>
                <text x={textX(i)} y={16} textAnchor={anchor(i)} className="funnel__stage">
                  {STAGE_NAMES[bar.stage as Stage]}
                </text>
                <Tooltip
                  content={
                    <>
                      <strong>{STAGE_NAMES[bar.stage as Stage]}</strong>
                      <div>
                        {bar.count} {bar.count === 1 ? "deal" : "deals"} reached this stage
                      </div>
                      <div>{formatMoney(bar.value)}</div>
                    </>
                  }
                >
                  <rect
                    className="funnel__bar"
                    tabIndex={0}
                    role="img"
                    aria-label={`${STAGE_NAMES[bar.stage as Stage]}: ${bar.count} deals reached this stage, ${formatMoney(bar.value)}`}
                    x={bar.x}
                    y={bar.height > 0 ? bar.y : layout.middle - 1}
                    width={bar.width}
                    height={Math.max(bar.height, 2)}
                    rx={4}
                    fill={STAGE_COLOURS[bar.stage as Stage].fill}
                    data-stage={bar.stage}
                    data-value={bar.value}
                  />
                </Tooltip>
                <text x={textX(i)} y={HEIGHT - 22} textAnchor={anchor(i)} className="funnel__value">
                  {formatMoneyShort(bar.value)}
                </text>
                <text x={textX(i)} y={HEIGHT - 6} textAnchor={anchor(i)} className="funnel__count">
                  {bar.count} {bar.count === 1 ? "deal" : "deals"}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </section>
  );
}
