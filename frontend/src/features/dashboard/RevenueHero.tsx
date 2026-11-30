import { ArrowDown, ArrowUp } from "lucide-react";
import { formatMoney } from "../../lib/money";
import { Money } from "../../ui/Money";
import { monthLabels, type Dashboard } from "./api";
import { RunningTotalChart } from "./RunningTotalChart";

/** Revenue won in the last 12 months, this month, the monthly average, and the running total (D1, D2). */
export function RevenueHero({ data }: { data: Dashboard }) {
  const { revenue, months } = data;
  const closed = revenue.deals_won + revenue.deals_lost;
  const lastMonth = monthLabels(months[months.length - 2].month).name;
  const change = revenue.change_pct === null ? null : Math.round(revenue.change_pct);

  return (
    <section className="panel hero" aria-labelledby="hero-title">
      <div className="hero__top">
        <div>
          <h2 className="label" id="hero-title">
            Revenue won in the last 12 months
          </h2>
          {/* The page's one hero figure has room for the full amount (spec 4.3). */}
          <p className="hero__figure num" data-testid="revenue-total">
            {formatMoney(revenue.total)}
          </p>
          <p className="hero__sub" data-testid="revenue-sub">
            {revenue.deals_won} {revenue.deals_won === 1 ? "deal" : "deals"} won.{" "}
            {revenue.win_rate === null
              ? "No deals closed yet."
              : `${Math.round(100 * revenue.win_rate)}% of the ${closed} deals closed were won.`}
          </p>
        </div>
        <dl className="hero__side">
          <div>
            <dt className="label">Won this month</dt>
            <dd className="hero__headline" data-testid="revenue-this-month">
              <Money amount={revenue.this_month} />
            </dd>
            {change !== null && (
              <dd
                className={
                  change >= 0 ? "hero__change hero__change--up" : "hero__change hero__change--down"
                }
              >
                {change >= 0 ? (
                  <ArrowUp size={14} aria-hidden="true" />
                ) : (
                  <ArrowDown size={14} aria-hidden="true" />
                )}
                <span className="visually-hidden">{change >= 0 ? "Up" : "Down"} </span>
                {Math.abs(change)}% on {lastMonth}
              </dd>
            )}
          </div>
          <div>
            <dt className="label">Monthly average</dt>
            <dd className="hero__headline" data-testid="revenue-average">
              <Money amount={revenue.monthly_average} />
            </dd>
          </div>
        </dl>
      </div>
      <RunningTotalChart months={months} />
    </section>
  );
}
