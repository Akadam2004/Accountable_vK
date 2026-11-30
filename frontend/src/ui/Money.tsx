import { formatMoney, formatMoneyShort } from "../lib/money";
import { Tooltip } from "./Tooltip";

/** A short amount ("$48.5K") with the full amount in a tooltip, for headline figures and totals. */
export function Money({ amount, className }: { amount: number; className?: string }) {
  const full = formatMoney(amount);
  return (
    <Tooltip content={full}>
      <button
        type="button"
        className={`tooltip-trigger num money${className ? ` ${className}` : ""}`}
      >
        {formatMoneyShort(amount)}
      </button>
    </Tooltip>
  );
}
