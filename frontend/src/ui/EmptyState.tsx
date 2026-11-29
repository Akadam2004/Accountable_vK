import type { ReactNode } from "react";

/** One plain line, and the add action where there is one (spec 4.5). */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <p>{children}</p>
      {action}
    </div>
  );
}
