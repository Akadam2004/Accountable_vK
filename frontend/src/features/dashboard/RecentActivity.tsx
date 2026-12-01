import { Link } from "react-router";
import { formatWhen } from "../../lib/dates";
import { ActivityIcon } from "../activities/TimelineEntry";
import type { Activity } from "../activities/api";

function Subject({ activity }: { activity: Activity }) {
  // A stage change names its deal and organization; anything else its deal and contact.
  const other =
    activity.type === "stage_change" ? activity.organization_name : activity.contact_name;
  if (activity.deal_id) {
    return (
      <>
        <Link className="recent__link" to={`/deals/${activity.deal_id}`}>
          {activity.deal_name}
        </Link>
        {other ? `, ${other}` : ""}
      </>
    );
  }
  return activity.contact_id ? (
    <Link className="recent__link" to={`/contacts/${activity.contact_id}`}>
      {activity.contact_name}
    </Link>
  ) : null;
}

/** The 10 newest activities of any type, in two columns, each linking to its record (spec D7). */
export function RecentActivity({ recent, today }: { recent: Activity[]; today: string }) {
  return (
    <section className="panel recent" aria-labelledby="recent-title">
      <div className="panel__head">
        <h2 id="recent-title">Recent activity</h2>
      </div>
      {recent.length === 0 ? (
        <p className="muted">No activity yet.</p>
      ) : (
        <ol className="recent__list">
          {recent.map((activity) => (
            <li key={activity.id} className="recent__item" data-testid="recent-item">
              <ActivityIcon activity={activity} />
              <div className="recent__body">
                <p>{activity.description}</p>
                <p className="recent__subject">
                  <Subject activity={activity} />
                  {/* Who added it, just their name (spec D7, 4.7). */}
                  {activity.created_by_name && (
                    <span className="recent__by"> · {activity.created_by_name}</span>
                  )}
                </p>
              </div>
              <time className="recent__when" dateTime={activity.occurred_at}>
                {formatWhen(activity.occurred_at, today)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
