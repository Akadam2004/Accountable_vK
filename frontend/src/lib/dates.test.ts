import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  daysFrom,
  formatDate,
  formatShortDate,
  formatWhen,
  isLate,
  isOverdue,
  nowISO,
  parseISODate,
  parseISODateTime,
  relativeDay,
  setTeamTimeZone,
  todayISO,
  toISODate,
} from "./dates";

const originalTZ = process.env.TZ;

// Behind UTC and ahead of it: "2026-03-12" read as UTC would land on the 11th in Los Angeles.
describe.each(["America/Los_Angeles", "Pacific/Auckland"])("in %s", (zone) => {
  beforeAll(() => {
    process.env.TZ = zone;
  });
  afterAll(() => {
    process.env.TZ = originalTZ;
  });

  it("runs in that time zone", () => {
    const offset = new Date(2026, 2, 12).getTimezoneOffset();
    expect(zone === "America/Los_Angeles" ? offset > 0 : offset < 0).toBe(true);
  });

  it("parseISODate keeps the day", () => {
    const date = parseISODate("2026-03-12");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 2, 12]);
    expect(toISODate(date)).toBe("2026-03-12");
    expect(toISODate(parseISODate("2026-03-12T23:30:00"))).toBe("2026-03-12");
  });

  it("parseISODateTime keeps the local time", () => {
    const date = parseISODateTime("2026-11-30T09:12:00");
    expect([date.getDate(), date.getHours(), date.getMinutes()]).toEqual([30, 9, 12]);
  });

  it("formatDate gives 12 Mar 2026", () => {
    expect(formatDate("2026-03-12")).toBe("12 Mar 2026");
    expect(formatDate("2027-01-01")).toBe("1 Jan 2027");
  });

  it("formatShortDate leaves out this year", () => {
    expect(formatShortDate("2026-12-18", "2026-11-30")).toBe("18 Dec");
    expect(formatShortDate("2027-01-29", "2026-11-30")).toBe("29 Jan 2027");
  });

  it("relativeDay for today, yesterday, tomorrow, in 3 days and 3 days ago", () => {
    const today = "2026-11-30";
    expect(relativeDay("2026-11-30", today)).toBe("Today");
    expect(relativeDay("2026-11-29", today)).toBe("Yesterday");
    expect(relativeDay("2026-12-01", today)).toBe("Tomorrow");
    expect(relativeDay("2026-12-03", today)).toBe("In 3 days");
    expect(relativeDay("2026-11-27", today)).toBe("3 days ago");
  });

  it("counts days across a daylight-saving change", () => {
    // Los Angeles moves its clocks on 8 March 2026, Auckland on 5 April 2026.
    expect(daysFrom("2026-03-09", "2026-03-07")).toBe(2);
    expect(daysFrom("2026-04-06", "2026-04-04")).toBe(2);
  });

  it("formatWhen gives today's time, or the day for older ones", () => {
    expect(formatWhen("2026-11-30T09:12:00", "2026-11-30")).toBe("Today, 9:12");
    expect(formatWhen("2026-11-29T16:05:00", "2026-11-30")).toBe("Yesterday, 16:05");
    expect(formatWhen("2026-11-27T15:20:00", "2026-11-30")).toBe("Fri 27 Nov");
  });

  it("isLate for open past its date, open due today, won and no date", () => {
    const today = "2026-11-30";
    expect(isLate({ stage: "proposal", close_date: "2026-11-29" }, today)).toBe(true);
    expect(isLate({ stage: "proposal", close_date: "2026-11-30" }, today)).toBe(false);
    expect(isLate({ stage: "won", close_date: "2026-01-01" }, today)).toBe(false);
    expect(isLate({ stage: "lost", close_date: "2026-01-01" }, today)).toBe(false);
    expect(isLate({ stage: "new", close_date: null }, today)).toBe(false);
  });

  it("isOverdue for not done and done", () => {
    const today = "2026-11-30";
    expect(isOverdue({ follow_up_date: "2026-11-24", done: false }, today)).toBe(true);
    expect(isOverdue({ follow_up_date: "2026-11-24", done: true }, today)).toBe(false);
    expect(isOverdue({ follow_up_date: "2026-11-30", done: false }, today)).toBe(false);
    expect(isOverdue({ follow_up_date: null, done: false }, today)).toBe(false);
  });
});

describe("the team's day (spec C23)", () => {
  // 3am in London: the 30th on a computer set to Tokyo, but still the 29th in New York.
  const MOMENT = new Date("2026-11-30T03:00:00Z");

  afterEach(() => setTeamTimeZone(null));

  it("is New York's, with New York as the team's zone, on a computer set to Tokyo", () => {
    vi.stubEnv("TZ", "Asia/Tokyo");
    vi.useFakeTimers({ toFake: ["Date"], now: MOMENT });
    setTeamTimeZone("America/New_York");
    expect(todayISO()).toBe("2026-11-29");
    expect(nowISO()).toBe("2026-11-29T22:00");
  });

  it("is the browser's with no team zone", () => {
    vi.stubEnv("TZ", "Asia/Tokyo");
    vi.useFakeTimers({ toFake: ["Date"], now: MOMENT });
    expect(todayISO()).toBe("2026-11-30");
    expect(nowISO()).toBe("2026-11-30T12:00");
  });

  it("is the browser's for a zone this browser doesn't know", () => {
    vi.stubEnv("TZ", "Asia/Tokyo");
    vi.useFakeTimers({ toFake: ["Date"], now: MOMENT });
    setTeamTimeZone("Nowhere/Atlantis");
    expect(todayISO()).toBe("2026-11-30");
  });
});
