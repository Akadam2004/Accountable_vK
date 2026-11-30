import type { ReactNode } from "react";
import { ModeToggle } from "./ModeToggle";

/** The title on the left, then the primary action and the mode toggle on the right (spec 4.4). */
export function PageHeader({
  title,
  children,
  accent,
}: {
  title: ReactNode;
  children?: ReactNode;
  accent?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {accent}
      </div>
      <div className="header-actions">
        {children}
        <ModeToggle />
      </div>
    </header>
  );
}
