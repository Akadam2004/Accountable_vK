import { Link } from "react-router";
import { daysFrom, formatDate, formatShortDate, relativeDay } from "../../lib/dates";
import { Button } from "../../ui/Button";
import { Tooltip } from "../../ui/Tooltip";
import { useToast } from "../../ui/Toaster";
import { useSetDone, type Activity } from "../activities/api";
import type { Dashboard } from "./api";

type Props = { followUps: Dashboard["follow_ups"]; today: string; onLog: () => void };

function When({ activity, today }: { activity: Activity; today: string }) {
  const date = activity.follow_up_date!;
  const days = daysFrom(date, today);
  const text = days < 0 ? `${formatShortDate(date, today)}, ${-days} ${days === -1 ? "day" : "days"} late` : relativeDay(date, today);
  return (
    <Tooltip content={formatDate(date)}>
      <span tabIndex={0} className={days < 0 ? "follow-up__when late-text" : "follow-up__when"}>
        {text}
      </span>
    </Tooltip>
  );
}

function Item({ activity, today }: { activity: Activity; today: string }) {
  const setDone = useSetDone();
  const toast = useToast();
  const who = activity.contact_name;
  return (
    <li className="follow-up" data-testid="follow-up">
      <input
        type="checkbox"
        className="check"
        checked={activity.done}
        disabled={setDone.isPending}
        aria-label={`Mark done: ${activity.description}`}
        onChange={(event) =>
          setDone.mutate(
            { id: activity.id, done: event.target.checked },
            { onError: (error) => toast(error.message, "error") },
          )
        }
      />
      <div className="follow-up__body">
        <p className="follow-up__text">{activity.description}</p>
        <p className="follow-up__meta">
          <span>
            {activity.deal_id ? (
              <Link className="follow-up__link" to={`/deals/${activity.deal_id}`}>
                {[who, activity.deal_name].filter(Boolean).join(", ")}
              </Link>
            ) : activity.contact_id ? (
              <Link className="follow-up__link" to={`/contacts/${activity.contact_id}`}>
                {who}
              </Link>
            ) : null}
          </span>
          <When activity={activity} today={today} />
        </p>
      </div>
    </li>
  );
}

/** Follow-ups not done yet: overdue, today and coming up, soonest first, each with Mark done (spec D6). */
export function FollowUps({ followUps, today, onLog }: Props) {
  const groups: [string, Activity[]][] = [
    ["Overdue", followUps.overdue],
    ["Today", followUps.today],
    ["Coming up", followUps.upcoming],
  ];
  const overdue = followUps.overdue.length;
  const none = groups.every(([, list]) => list.length === 0);

  return (
    <aside className="panel follow-ups" aria-labelledby="follow-ups-title">
      <div className="panel__head follow-ups__head">
        <h2 id="follow-ups-title">Follow-ups</h2>
        {overdue > 0 && (
          <span className="badge badge--late" data-testid="overdue-badge">
            {overdue} overdue
          </span>
        )}
      </div>
      {none && <p className="muted">Nothing to follow up. Log a call, email or note with a follow-up date.</p>}
      {groups.map(([title, list]) =>
        list.length > 0 ? (
          <section key={title} className="follow-ups__group" aria-label={title}>
            <h3 className="follow-ups__title">{title}</h3>
            <ul className="follow-ups__list">
              {list.map((activity) => (
                <Item key={activity.id} activity={activity} today={today} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
      <div className="follow-ups__foot">
        <Button variant="ghost" onClick={onLog}>
          Log activity
        </Button>
      </div>
    </aside>
  );
}
