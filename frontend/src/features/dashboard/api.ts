import { useQuery } from "@tanstack/react-query";
import { get } from "../../lib/api";
import type { OpenStage, Stage } from "../../lib/stages";
import type { Activity } from "../activities/api";

export type MonthFigures = {
  month: string;
  won_value: number;
  won_count: number;
  lost_count: number;
  lost_value: number;
  running_total: number;
};

export type FunnelStage = {
  stage: Stage;
  count: number;
  value: number;
  carried_on_pct: number | null;
};

export type Dashboard = {
  today: string;
  months: MonthFigures[];
  revenue: {
    total: number;
    deals_won: number;
    deals_lost: number;
    win_rate: number | null;
    this_month: number;
    last_month: number;
    change_pct: number | null;
    monthly_average: number;
  };
  pipeline: {
    count: number;
    value: number;
    expected: number;
    stages: {
      stage: OpenStage;
      count: number;
      value: number;
      expected: number;
      probability: number;
    }[];
  };
  funnel: FunnelStage[];
  follow_ups: { overdue: Activity[]; today: Activity[]; upcoming: Activity[] };
  recent: Activity[];
};

export function useDashboard() {
  return useQuery({ queryKey: ["dashboard"], queryFn: () => get<Dashboard>("/dashboard") });
}

const MONTHS_LONG = [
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

/** "2026-11" as "Nov", "November 2026" and its year. */
export function monthLabels(key: string) {
  const [year, month] = key.split("-").map(Number);
  const long = MONTHS_LONG[month - 1];
  return { short: long.slice(0, 3), long: `${long} ${year}`, name: long, year, month };
}
