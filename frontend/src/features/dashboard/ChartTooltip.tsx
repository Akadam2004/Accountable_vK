import type { ReactNode } from "react";

/** The small raised panel every chart's tooltip uses, with the full amounts. */
export function ChartTooltip({ title, lines }: { title: ReactNode; lines: ReactNode[] }) {
  return (
    <div className="tooltip chart-tooltip">
      <strong>{title}</strong>
      {lines.map((line, i) => (
        <div key={i}>{line}</div>
      ))}
    </div>
  );
}
