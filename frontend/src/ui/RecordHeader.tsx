import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { ModeToggle } from "./ModeToggle";

/** A record page's title and the mode toggle, with the way back to its list above them. */
export function RecordHeader({
  back,
  backLabel,
  title,
  badges,
}: {
  back: string;
  backLabel: string;
  title: string;
  badges?: ReactNode;
}) {
  return (
    <header className="record-header">
      <Link to={back} className="record-header__back">
        <ChevronLeft size={16} aria-hidden="true" />
        {backLabel}
      </Link>
      <div className="title-row">
        <div className="record-header__title">
          <h1>{title}</h1>
          {badges}
        </div>
        <ModeToggle />
      </div>
    </header>
  );
}

/** The record wasn't found, or couldn't be loaded. */
export function RecordProblem({
  message,
  back,
  backLabel,
}: {
  message: string;
  back: string;
  backLabel: string;
}) {
  return (
    <div className="not-found">
      <header className="title-row">
        <h1>{message}</h1>
        <ModeToggle />
      </header>
      <p>
        <Link to={back} className="link">
          {backLabel}
        </Link>
      </p>
    </div>
  );
}
