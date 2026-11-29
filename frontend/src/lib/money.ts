// Money is whole US dollars, always shown with its "$" (spec 4.3 and 4.7).

/** The full amount: "$48,500". Used in tables, forms and tooltips. */
export function formatMoney(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}$${Math.abs(rounded).toLocaleString("en-US")}`;
}

const oneDecimal = (n: number) => {
  const text = (Math.round(n * 10) / 10).toFixed(1);
  return text.endsWith(".0") ? text.slice(0, -2) : text;
};

/**
 * Expected revenue in dollars: the sum of value × probability, kept exact (in hundredths
 * of a dollar) and divided once at the end. Format it with `formatMoney` to round it once,
 * so column totals and the board total always agree.
 */
export function expectedRevenue(deals: { value: number; probability: number }[]): number {
  const hundredths = deals.reduce((sum, deal) => sum + deal.value * deal.probability, 0);
  return hundredths / 100;
}

/** A short amount for charts and headline figures: "$1.2M", "$48.5K", "$900". */
export function formatMoneyShort(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  const n = Math.abs(amount);
  // Round to the unit first, so $999,950 reads "$1M" rather than "$1000K".
  if (Math.round(n / 100) / 10 >= 1000) {
    return `${sign}$${oneDecimal(n / 1e6)}M`;
  }
  if (Math.round(n) >= 1000) {
    return `${sign}$${oneDecimal(n / 1e3)}K`;
  }
  return `${sign}$${Math.round(n)}`;
}
