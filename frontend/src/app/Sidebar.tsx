import {
  Building2,
  CircleDollarSign,
  Kanban,
  LayoutDashboard,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NavLink } from "react-router";
import { formatLongDate, parseISODate, todayISO } from "../lib/dates";
import { Logo } from "../ui/Logo";
import { Tooltip } from "../ui/Tooltip";

const SECTIONS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: CircleDollarSign },
  { to: "/pipeline", label: "Pipeline", icon: Kanban },
];

/** The 232px sidebar, or a 72px icon rail on the pipeline (spec 4.4). */
export function Sidebar({ rail }: { rail: boolean }) {
  return (
    <nav className="sidebar" aria-label="Main">
      <div className="sidebar__brand">
        <Logo />
        {!rail && <span className="sidebar__wordmark">Accountable</span>}
      </div>
      <ul className="sidebar__list">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => {
          const link = (
            <NavLink
              to={to}
              end={end}
              className="sidebar__link"
              aria-label={rail ? label : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              {!rail && <span>{label}</span>}
            </NavLink>
          );
          return (
            <li key={to}>
              {rail ? (
                <Tooltip content={label} side="right">
                  {link}
                </Tooltip>
              ) : (
                link
              )}
            </li>
          );
        })}
      </ul>
      {!rail && (
        <p className="sidebar__today" data-testid="today">
          {formatLongDate(parseISODate(todayISO()))}
        </p>
      )}
    </nav>
  );
}
