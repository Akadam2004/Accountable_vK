import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { daysFrom, formatDate, formatShortDate, relativeDay } from "../../lib/dates";
import { Button } from "../../ui/Button";
import { Tooltip } from "../../ui/Tooltip";
import { useToast } from "../../ui/Toaster";
import { useSetDone, type Activity } from "../activities/api";
import type { Dashboard } from "./api";

type Props = { followUps: Dashboard["follow_ups"]; today: string; onLog: () => void };

/** How long a ticked follow-up stays in the list, ticked, before it fades out. */
export const SHOWN_DONE_MS = 1200;
const FADE_MS = 200;

/**
 * Where a follow-up is after its checkbox is clicked: saving the tick, ticked and still
 * shown, saving an untick, or fading out of the list.
 */
type Phase = "saving" | "done" | "undoing" | "leaving";

function When({ activity, today, done }: { activity: Activity; today: string; done: boolean }) {
  const date = activity.follow_up_date!;
  const days = daysFrom(date, today);
  // "24 Nov, 6 days late", then "Today", "Tomorrow", "In 3 days" (spec 4.7), with the full date in a tooltip.
  const text =
    days < 0
      ? `${formatShortDate(date, today)}, ${-days} ${days === -1 ? "day" : "days"} late`
      : relativeDay(date, today);
  return (
    <Tooltip content={formatDate(date)}>
      <button
        type="button"
        className={`tooltip-trigger follow-up__when${days < 0 && !done ? " late-text" : ""}`}
      >
        {text}
      </button>
    </Tooltip>
  );
}

type ItemProps = {
  activity: Activity;
  today: string;
  phase?: Phase;
  onToggle: (done: boolean) => void;
};

function Item({ activity, today, phase, onToggle }: ItemProps) {
  const busy = phase === "saving" || phase === "undoing";
  const done = activity.done || phase === "done" || phase === "undoing" || phase === "leaving";
  const who = activity.contact_name;
  const className = [
    "follow-up",
    done && "follow-up--done",
    phase === "leaving" && "follow-up--leaving",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={className} data-testid="follow-up">
      <input
        type="checkbox"
        className="check"
        data-id={activity.id}
        checked={done}
        // Not `disabled` while saving: that would throw keyboard focus off the page.
        aria-busy={busy || undefined}
        aria-label={`Mark done: ${activity.description}`}
        onChange={(event) => {
          if (!busy) onToggle(event.target.checked);
        }}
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
            {/* Who added it, just their name (spec D6, 4.7). */}
            {activity.created_by_name && (
              <span className="follow-up__by"> · {activity.created_by_name}</span>
            )}
          </span>
          <When activity={activity} today={today} done={done} />
        </p>
      </div>
    </li>
  );
}

/**
 * Follow-ups not done yet: overdue, today and coming up, soonest first, each with Mark done (spec D6).
 *
 * A ticked follow-up stays in the list, ticked and greyed, for a moment, then fades out, and
 * a toast says so with an Undo. The tick shows once it's saved (spec N4). Keyboard focus
 * moves on to the next follow-up rather than falling off the page.
 */
export function FollowUps({ followUps, today, onLog }: Props) {
  const queryClient = useQueryClient();
  // The dashboard isn't refreshed straight after a tick, or the follow-up would vanish at once.
  const markDone = useSetDone({ skipRefresh: [["dashboard"]] });
  const markNotDone = useSetDone();
  const toast = useToast();

  const [phases, setPhases] = useState<ReadonlyMap<number, Phase>>(new Map());
  // A copy that async work and timers can read without going stale.
  const phasesNow = useRef<ReadonlyMap<number, Phase>>(phases);
  const timers = useRef(new Map<number, number[]>());
  // For each ticked follow-up, the one to focus when it leaves.
  const focusNext = useRef(new Map<number, number | null>());
  const panel = useRef<HTMLElement>(null);

  const order = [...followUps.overdue, ...followUps.today, ...followUps.upcoming];

  function setPhase(id: number, phase: Phase | null, { onlyIfShown = false } = {}) {
    const current = phasesNow.current;
    if (onlyIfShown && !current.has(id)) return;
    const next = new Map(current);
    if (phase) next.set(id, phase);
    else next.delete(id);
    phasesNow.current = next;
    setPhases(next);
  }

  function clearTimers(id: number) {
    timers.current.get(id)?.forEach((timer) => window.clearTimeout(timer));
    timers.current.delete(id);
  }

  function leaveLater(id: number) {
    clearTimers(id);
    timers.current.set(id, [
      window.setTimeout(() => setPhase(id, "leaving", { onlyIfShown: true }), SHOWN_DONE_MS),
      window.setTimeout(() => {
        timers.current.delete(id);
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      }, SHOWN_DONE_MS + FADE_MS),
    ]);
  }

  async function untick(activity: Activity) {
    const id = activity.id;
    clearTimers(id);
    const shown = phasesNow.current.has(id);
    setPhase(id, "undoing", { onlyIfShown: true });
    try {
      // This save refreshes the dashboard too, which brings the follow-up back if it had gone.
      await markNotDone.mutateAsync({ id, done: false });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't save that. Try again.", "error");
      if (shown && phasesNow.current.has(id)) {
        setPhase(id, "done");
        leaveLater(id);
      }
      return;
    }
    focusNext.current.delete(id);
    setPhase(id, null);
  }

  async function tick(activity: Activity) {
    const id = activity.id;
    const index = order.findIndex((a) => a.id === id);
    const staying = (a: Activity) => !phasesNow.current.has(a.id);
    const next =
      order.slice(index + 1).find(staying) ?? order.slice(0, index).reverse().find(staying);

    setPhase(id, "saving");
    try {
      await markDone.mutateAsync({ id, done: true });
    } catch (error) {
      setPhase(id, null);
      toast(error instanceof Error ? error.message : "Couldn't save that. Try again.", "error");
      return;
    }
    focusNext.current.set(id, next?.id ?? null);
    setPhase(id, "done");
    toast(`Marked done: ${activity.description}`, "info", {
      label: "Undo",
      altText: "Untick it on its contact or deal page to undo",
      onAction: () => void untick(activity),
    });
    leaveLater(id);
  }

  // Once a ticked follow-up has left the list, forget it, and if keyboard focus left with
  // it, move focus to the next follow-up (or Log activity when none are left).
  useEffect(() => {
    const present = new Set(
      [...followUps.overdue, ...followUps.today, ...followUps.upcoming].map((a) => a.id),
    );
    const gone = [...phasesNow.current.keys()].filter((id) => !present.has(id));
    if (gone.length === 0) return;

    let target: number | null = null;
    const next = new Map(phasesNow.current);
    for (const id of gone) {
      timers.current.get(id)?.forEach((timer) => window.clearTimeout(timer));
      timers.current.delete(id);
      target ??= focusNext.current.get(id) ?? null;
      focusNext.current.delete(id);
      next.delete(id);
    }
    phasesNow.current = next;
    setPhases(next);

    const active = document.activeElement;
    if (active && active !== document.body) return;
    const root = panel.current;
    const box =
      (target !== null && root?.querySelector<HTMLInputElement>(`input[data-id="${target}"]`)) ||
      root?.querySelector<HTMLInputElement>(".follow-up:not(.follow-up--done) .check");
    (box || root?.querySelector<HTMLButtonElement>(".follow-ups__foot button"))?.focus();
  }, [followUps]);

  // Leaving the page while a follow-up is still on show: refresh the dashboard for next time.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      const waiting = pending.size > 0;
      pending.forEach((list) => list.forEach((timer) => window.clearTimeout(timer)));
      pending.clear();
      if (waiting) void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    };
  }, [queryClient]);

  const groups: [string, Activity[]][] = [
    ["Overdue", followUps.overdue],
    ["Today", followUps.today],
    ["Coming up", followUps.upcoming],
  ];
  const overdue = followUps.overdue.length;
  const none = groups.every(([, list]) => list.length === 0);

  return (
    <aside className="panel follow-ups" aria-labelledby="follow-ups-title" ref={panel}>
      <div className="panel__head follow-ups__head">
        <h2 id="follow-ups-title">Follow-ups</h2>
        {overdue > 0 && (
          <span className="badge badge--late" data-testid="overdue-badge">
            {overdue} overdue
          </span>
        )}
      </div>
      {none && (
        <p className="muted">
          Nothing to follow up. Log a call, email or note with a follow-up date.
        </p>
      )}
      {groups.map(([title, list]) =>
        list.length > 0 ? (
          <section key={title} className="follow-ups__group" aria-label={title}>
            <h3 className="follow-ups__title">{title}</h3>
            <ul className="follow-ups__list">
              {list.map((activity) => (
                <Item
                  key={activity.id}
                  activity={activity}
                  today={today}
                  phase={phases.get(activity.id)}
                  onToggle={(done) => void (done ? tick(activity) : untick(activity))}
                />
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
