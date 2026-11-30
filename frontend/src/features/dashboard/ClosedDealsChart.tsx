import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney } from "../../lib/money";
import { monthLabels, type MonthFigures } from "./api";
import { ChartTooltip } from "./ChartTooltip";
import { MonthTick } from "./RunningTotalChart";

const WON = "#06D6A0";
const LOST = "#9DB0B6";
const INK_MUTED = "#4F6E79";

type Point = MonthFigures & {
  label: string;
  long: string;
  year: number;
  showYear: boolean;
  won: number;
  lost: number;
};

/** Deals closed each month: won above a centre line, lost below it (spec D5). */
export function ClosedDealsChart({ months }: { months: MonthFigures[] }) {
  const points: Point[] = months.map((m, i) => {
    const labels = monthLabels(m.month);
    return {
      ...m,
      label: labels.short,
      long: labels.long,
      year: labels.year,
      showYear: i === 0 || labels.month === 1,
      won: m.won_count,
      lost: -m.lost_count,
    };
  });
  const max = Math.max(3, ...months.map((m) => Math.max(m.won_count, m.lost_count)));
  const ticks = Array.from({ length: 2 * max + 1 }, (_, i) => i - max).filter((t) => t !== 0);

  return (
    <section className="panel closed-chart" aria-labelledby="closed-title">
      <div className="panel__head">
        <h2 id="closed-title">Deals closed by month</h2>
        <ul className="legend" aria-label="Key">
          <li>
            <i className="swatch" style={{ background: WON }} aria-hidden="true" />
            Won, above the line
          </li>
          <li>
            <i className="swatch" style={{ background: LOST }} aria-hidden="true" />
            Lost, below
          </li>
        </ul>
      </div>
      <div data-testid="closed-deals-chart">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart
            data={points}
            stackOffset="sign"
            margin={{ top: 16, right: 8, bottom: 0, left: -8 }}
            barCategoryGap={5}
          >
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
              domain={[-max, max]}
              ticks={ticks}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={40}
              tickFormatter={(value: number) => String(Math.abs(value))}
              tick={{ className: "axis-text axis-text--num", fill: INK_MUTED }}
            />
            <ReferenceLine y={0} stroke={INK_MUTED} />
            <Tooltip
              cursor={{ fill: "rgba(7, 59, 76, 0.05)" }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point = active && (payload?.[0]?.payload as Point | undefined);
                if (!point) return null;
                return (
                  <ChartTooltip
                    title={point.long}
                    lines={[
                      `${point.won_count} won, ${formatMoney(point.won_value)}`,
                      `${point.lost_count} lost, ${formatMoney(point.lost_value)}`,
                    ]}
                  />
                );
              }}
            />
            <Bar
              dataKey="won"
              name="Won"
              stackId="closed"
              fill={WON}
              maxBarSize={22}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="lost"
              name="Lost"
              stackId="closed"
              fill={LOST}
              maxBarSize={22}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="visually-hidden">
        {points.map((p) => `${p.long}: ${p.won_count} won, ${p.lost_count} lost.`).join(" ")}
      </p>
    </section>
  );
}
