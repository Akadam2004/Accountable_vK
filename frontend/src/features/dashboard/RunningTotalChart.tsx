import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, formatMoneyShort } from "../../lib/money";
import { monthLabels, type MonthFigures } from "./api";
import { ChartTooltip } from "./ChartTooltip";

const SEA_GREEN = "#06D6A0";
const SEA_GREEN_TEXT = "#037A5C";
const INK_MUTED = "#4F6E79";

type Point = MonthFigures & { label: string; long: string; showYear: boolean; year: number };

/** A month on the axis, with the year under the first month and under January. */
export function MonthTick({
  x = 0,
  y = 0,
  payload,
  points,
}: {
  x?: number;
  y?: number;
  payload?: { value: string };
  points: Point[];
}) {
  const point = points.find((p) => p.month === payload?.value);
  if (!point) return null;
  return (
    <g transform={`translate(${x},${y})`}>
      <text y={12} textAnchor="middle" className="axis-text">
        {point.label}
      </text>
      {point.showYear && (
        <text y={27} textAnchor="middle" className="axis-text axis-text--num">
          {point.year}
        </text>
      )}
    </g>
  );
}

function niceMax(value: number): number {
  if (value <= 0) return 1000;
  const step = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10]) {
    if (m * step >= value * 1.05) return m * step;
  }
  return 10 * step;
}

/** The running total of revenue won, one point a month (spec D2). */
export function RunningTotalChart({ months }: { months: MonthFigures[] }) {
  const points: Point[] = months.map((m, i) => {
    const labels = monthLabels(m.month);
    return {
      ...m,
      label: labels.short,
      long: labels.long,
      year: labels.year,
      showYear: i === 0 || labels.month === 1,
    };
  });
  const last = points[points.length - 1];
  const max = niceMax(Math.max(...points.map((p) => p.running_total)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));

  return (
    <div className="running-total" data-testid="running-total-chart">
      <ResponsiveContainer width="100%" height={280}>
        {/* The plot runs from 20px to 240px down, as in option B, with the months under it. */}
        <AreaChart data={points} margin={{ top: 20, right: 28, bottom: 0, left: 4 }}>
          <CartesianGrid vertical={false} stroke="#E1E8EA" />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            interval={0}
            height={40}
            tick={<MonthTick points={points} />}
          />
          <YAxis
            domain={[0, max]}
            ticks={ticks}
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(value: number) => formatMoneyShort(value)}
            tick={{ className: "axis-text axis-text--num", fill: INK_MUTED }}
          />
          <Tooltip
            cursor={{ stroke: INK_MUTED, strokeDasharray: "2 3" }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const point = active && (payload?.[0]?.payload as Point | undefined);
              if (!point) return null;
              return (
                <ChartTooltip
                  title={point.long}
                  lines={[
                    `${formatMoney(point.won_value)} won this month`,
                    `${formatMoney(point.running_total)} so far`,
                  ]}
                />
              );
            }}
          />
          <Area
            type="linear"
            dataKey="running_total"
            name="Revenue won, running total"
            stroke={SEA_GREEN_TEXT}
            strokeWidth={2}
            strokeLinejoin="round"
            fill={SEA_GREEN}
            fillOpacity={0.15}
            isAnimationActive={false}
            activeDot={{ r: 6, fill: SEA_GREEN_TEXT, stroke: "#FFFFFF", strokeWidth: 2 }}
            dot={(props: { cx?: number; cy?: number; index?: number }) => {
              const { cx = 0, cy = 0, index = 0 } = props;
              const isLast = index === points.length - 1;
              return (
                <g key={`dot-${index}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isLast ? 5 : 4}
                    fill={SEA_GREEN_TEXT}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                  {isLast && (
                    <text x={cx - 10} y={cy - 12} textAnchor="end" className="chart-end-label">
                      {formatMoneyShort(last.running_total)}
                    </text>
                  )}
                </g>
              );
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
