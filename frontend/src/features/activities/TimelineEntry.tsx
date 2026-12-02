import { ArrowRight, Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router";
import { formatDate, formatWhen, isOverdue, relativeDay, todayISO } from "../../lib/dates";
import { STAGE_COLOURS } from "../../lib/stages";
import { IconButton } from "../../ui/Button";
import { Tooltip } from "../../ui/Tooltip";
import { TYPE_NAMES, type Activity } from "./api";

const ICONS = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowRight } as const;

/** The round icon: the type's, or an arrow in the new stage's colour for a stage change. */
export function ActivityIcon({ activity, size = 32 }: { activity: Activity; size?: number }) {
  const Icon = ICONS[activity.type];
  const stage =
    activity.type === "stage_change" && activity.to_stage ? STAGE_COLOURS[activity.to_stage] : null;
  return (
    <span
      className="activity-icon"
      style={{
        width: size,
        height: size,
        background: stage ? stage.fill : "var(--strip)",
        color: stage ? stage.pillText : "var(--ink)",
      }}
      aria-hidden="true"
    >
      <Icon size={Math.round(size * 0.47)} />
    </span>
  );
}

function followUpText(date: string, done: boolean, overdue: boolean, today: string): string {
  const when = relativeDay(date, today).toLowerCase();
  if (overdue) return `Follow-up due ${when}`;
  if (done) return `Follow-up ${when}`;
  return `Follow up ${when}`;
}

type RecordLink = { href: string; name: string | null };

/** The records an entry links to that the page it's on isn't: the other one on a contact or
deal page, and both on an organization's (spec R4, R6). */
function otherLinks(activity: Activity, context: Props["context"]): RecordLink[] {
  const contact = activity.contact_id
    ? { href: `/contacts/${activity.contact_id}`, name: activity.contact_name }
    : null;
  const deal = activity.deal_id
    ? { href: `/deals/${activity.deal_id}`, name: activity.deal_name }
    : null;
  const links = context === "contact" ? [deal] : context === "deal" ? [contact] : [contact, deal];
  return links.filter((link) => link !== null);
}

/** The type, when it happened, who added it (spec R4, U7) and the records it's linked to. */
function EntryMeta({
  activity,
  today,
  links,
}: {
  activity: Activity;
  today: string;
  links: RecordLink[];
}) {
  return (
    <p className="timeline__meta">
      <span>{TYPE_NAMES[activity.type]}</span>
      <span aria-hidden="true">·</span>
      <time dateTime={activity.occurred_at}>{formatWhen(activity.occurred_at, today)}</time>
      {activity.created_by_name && (
        <>
          <span aria-hidden="true">·</span>
          <span className="timeline__by">{activity.created_by_name}</span>
        </>
      )}
      {links.map((link) => (
        <Fragment key={link.href}>
          <span aria-hidden="true">·</span>
          <Link className="link" to={link.href}>
            {link.name}
          </Link>
        </Fragment>
      ))}
    </p>
  );
}

type Props = {
  activity: Activity;
  /** The page the timeline is on, so the entry links to the records that aren't it. */
  context: "contact" | "deal" | "organization";
  today?: string;
  onEdit?: (activity: Activity) => void;
  onDelete?: (activity: Activity) => void;
  onToggleDone?: (activity: Activity, done: boolean) => void;
};

export function TimelineEntry({
  activity,
  context,
  today = todayISO(),
  onEdit,
  onDelete,
  onToggleDone,
}: Props) {
  const isStageChange = activity.type === "stage_change";
  const overdue = isOverdue(activity, today);

  return (
    <li className="timeline__entry" data-testid="timeline-entry">
      <ActivityIcon activity={activity} />
      <div className="timeline__body">
        <div className="timeline__top">
          <p className="timeline__text">{activity.description}</p>
          {!isStageChange && (onEdit || onDelete) && (
            <div className="timeline__actions">
              {onEdit && (
                <IconButton
                  label={`Edit ${TYPE_NAMES[activity.type].toLowerCase()}: ${activity.description}`}
                  onClick={() => onEdit(activity)}
                >
                  <Pencil size={14} aria-hidden="true" />
                </IconButton>
              )}
              {onDelete && (
                <IconButton
                  label={`Delete ${TYPE_NAMES[activity.type].toLowerCase()}: ${activity.description}`}
                  className="icon-btn--danger"
                  onClick={() => onDelete(activity)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </IconButton>
              )}
            </div>
          )}
        </div>
        <EntryMeta activity={activity} today={today} links={otherLinks(activity, context)} />
        {activity.follow_up_date && (
          <div className="timeline__follow-up">
            <label className="timeline__done">
              <input
                type="checkbox"
                className="check"
                checked={activity.done}
                onChange={(event) => onToggleDone?.(activity, event.target.checked)}
                aria-label={`Mark done: ${activity.description}`}
              />
              <span aria-hidden="true">Done</span>
            </label>
            <Tooltip content={formatDate(activity.follow_up_date)}>
              <button
                type="button"
                className={
                  overdue
                    ? "tooltip-trigger timeline__due late-text"
                    : activity.done
                      ? "tooltip-trigger timeline__due muted"
                      : "tooltip-trigger timeline__due"
                }
                data-overdue={overdue || undefined}
              >
                {followUpText(activity.follow_up_date, activity.done, overdue, today)}
              </button>
            </Tooltip>
          </div>
        )}
      </div>
    </li>
  );
}
