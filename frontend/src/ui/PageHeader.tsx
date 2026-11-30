import type { ReactNode } from "react";

/** The title on the left and the primary action on the right (spec 4.4). */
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
      {children && <div className="page-header__actions">{children}</div>}
    </header>
  );
}
