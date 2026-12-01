// Dates are sent as ISO strings ("2026-03-12", "2026-03-12T09:05:00") and read as local
// dates and times. Never `new Date("YYYY-MM-DD")`, which reads as UTC midnight and lands
// on the day before in the Americas.

import { isOpen, type Stage } from "./stages";

export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const pad = (n: number) => String(n).padStart(2, "0");

/** A local date as "YYYY-MM-DD". */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A local date and time as "YYYY-MM-DDTHH:MM", the value a datetime-local input takes. */
export function toISODateTime(date: Date): string {
  return `${toISODate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

let teamTimeZone: string | null = null;

/**
 * The team's time zone (spec C23), from `GET /api/me`, so "Today" and Late are the team's day
 * on a computer set to another zone. With none, the browser's own clock is the team's.
 */
export function setTeamTimeZone(zone: string | null) {
  teamTimeZone = zone;
}

/** The team's time now, as a local date with the same year, month, day and time. */
function teamNow(): Date {
  const now = new Date();
  if (!teamTimeZone) return now;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: teamTimeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      hourCycle: "h23",
    }).formatToParts(now);
  } catch {
    return now; // A zone this browser doesn't know.
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return new Date(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
}

/** Today in the team's time zone, as "YYYY-MM-DD". */
export function todayISO(): string {
  return toISODate(teamNow());
}

/** The team's time now, as "YYYY-MM-DDTHH:MM", the value a datetime-local input takes. */
export function nowISO(): string {
  return toISODateTime(teamNow());
}

/** "2026-03-12" (or the date part of "2026-03-12T09:05:00") as a local date at midnight. */
export function parseISODate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "2026-03-12T09:05:00" as a local date and time. */
export function parseISODateTime(value: string): Date {
  const date = parseISODate(value);
  const [hours = 0, minutes = 0, seconds = 0] = (value.split("T")[1] ?? "").split(":").map(Number);
  date.setHours(hours, minutes, Math.floor(seconds));
  return date;
}

const asDate = (value: string | Date) => (typeof value === "string" ? parseISODate(value) : value);

/** "12 Mar 2026". */
export function formatDate(value: string | Date): string {
  const date = asDate(value);
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** "12 Mar" this year, "12 Mar 2027" in another. */
export function formatShortDate(value: string | Date, today: string = todayISO()): string {
  const date = asDate(value);
  const sameYear = date.getFullYear() === parseISODate(today).getFullYear();
  return sameYear ? `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}` : formatDate(date);
}

/** "Monday 30 November 2026", for the sidebar. */
export function formatLongDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`;
}

/** "9:12". */
export function formatTime(value: string | Date): string {
  const date = typeof value === "string" ? parseISODateTime(value) : value;
  return `${date.getHours()}:${pad(date.getMinutes())}`;
}

/** Whole days from `today` to `value`: 1 is tomorrow, -1 yesterday. */
export function daysFrom(value: string, today: string = todayISO()): number {
  const ms = parseISODate(value).getTime() - parseISODate(today).getTime();
  // Round, so a daylight-saving change in between doesn't cost a day.
  return Math.round(ms / 86_400_000);
}

/** "Today", "Yesterday", "Tomorrow", "In 3 days" or "3 days ago". */
export function relativeDay(value: string, today: string = todayISO()): string {
  const n = daysFrom(value, today);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return n > 0 ? `In ${n} days` : `${-n} days ago`;
}

/** "Today, 9:12", "Yesterday, 16:05", or "Fri 27 Nov" for older ones. */
export function formatWhen(value: string, today: string = todayISO()): string {
  const n = daysFrom(value, today);
  if (n === 0) return `Today, ${formatTime(value)}`;
  if (n === -1) return `Yesterday, ${formatTime(value)}`;
  const date = parseISODate(value);
  return `${WEEKDAYS[date.getDay()].slice(0, 3)} ${formatShortDate(date, today)}`;
}

/** A deal still open after its close date (spec T5). */
export function isLate(
  deal: { stage: Stage; close_date: string | null },
  today: string = todayISO(),
): boolean {
  return isOpen(deal.stage) && deal.close_date !== null && deal.close_date.slice(0, 10) < today;
}

/** A follow-up not done and due before today. */
export function isOverdue(
  activity: { follow_up_date: string | null; done: boolean },
  today: string = todayISO(),
): boolean {
  return !activity.done && activity.follow_up_date !== null && activity.follow_up_date < today;
}
