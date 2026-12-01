// A small, consistent set of records for the tests, dated around 30 November 2026.

import { vi } from "vitest";
import type { Activity } from "../features/activities/api";
import type { Contact, ContactDetail } from "../features/contacts/api";
import type { Dashboard } from "../features/dashboard/api";
import type { Deal, DealDetail } from "../features/deals/api";
import type { Organization, OrganizationDetail } from "../features/organizations/api";

export const TODAY = "2026-11-30";

/** Makes today 30 November 2026, 10:00. Only the date is faked; timers stay real. */
export function pinToday() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 30, 10, 0));
}

/** Added by Alex Morgan, the stand-in, and not changed since (spec 2.1b). */
const stamps = {
  created_at: "2026-01-10T09:00:00",
  updated_at: "2026-01-10T09:00:00",
  created_by_name: "Alex Morgan",
  updated_by_name: "Alex Morgan",
  version: 1,
};

/** Added by Alex Morgan, then changed by Jordan Blake. */
const changedByJordan = {
  ...stamps,
  updated_at: "2026-11-28T15:20:00",
  updated_by_name: "Jordan Blake",
  version: 2,
};

export const northwind: Organization = {
  id: 1,
  name: "Northwind Ltd",
  website: "northwind.com",
  industry: "Wholesale",
  notes: "Two warehouses.",
  contact_count: 1,
  deal_count: 2,
  open_value: 48500,
  ...changedByJordan,
};

export const harbor: Organization = {
  id: 2,
  name: "Harbor Logistics",
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_value: 0,
  ...stamps,
};

export const grace: Contact = {
  id: 7,
  name: "Grace Liu",
  email: "grace.liu@northwind.com",
  phone: "555 0100",
  job_title: "Head of Operations",
  organization_id: 1,
  organization_name: "Northwind Ltd",
  status: "customer",
  ...stamps,
};

export const sam: Contact = {
  id: 8,
  name: "Sam Okafor",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  ...stamps,
};

export const rollout: Deal = {
  id: 3,
  name: "Warehouse rollout",
  stage: "proposal",
  value: 48500,
  probability: 50,
  close_date: "2026-12-15",
  position: 0,
  furthest_stage: "proposal",
  organization_id: 1,
  organization_name: "Northwind Ltd",
  contact_id: 7,
  contact_name: "Grace Liu",
  ...stamps,
};

/** Open, with a close date already past. */
export const fleet: Deal = {
  id: 5,
  name: "Fleet tracking",
  stage: "negotiation",
  value: 30000,
  probability: 75,
  close_date: "2026-11-20",
  position: 0,
  furthest_stage: "negotiation",
  organization_id: null,
  organization_name: null,
  contact_id: 8,
  contact_name: "Sam Okafor",
  ...stamps,
};

export const renewal: Deal = {
  id: 4,
  name: "Annual renewal",
  stage: "won",
  value: 22000,
  probability: 100,
  close_date: "2026-11-02",
  position: 0,
  furthest_stage: "won",
  organization_id: 1,
  organization_name: "Northwind Ltd",
  contact_id: null,
  contact_name: null,
  ...stamps,
};

const links = { from_stage: null, to_stage: null, ...stamps };

/** On Grace's timeline and the rollout's, with a follow-up in two days. */
export const call: Activity = {
  id: 11,
  type: "call",
  description: "Call Grace about the quote",
  occurred_at: "2026-11-27T09:12:00",
  follow_up_date: "2026-12-02",
  done: false,
  contact_id: 7,
  contact_name: "Grace Liu",
  deal_id: 3,
  deal_name: "Warehouse rollout",
  organization_name: "Northwind Ltd",
  ...links,
};

export const note: Activity = {
  id: 12,
  type: "note",
  description: "Prefers email to calls",
  occurred_at: "2026-11-20T15:00:00",
  follow_up_date: null,
  done: false,
  contact_id: 7,
  contact_name: "Grace Liu",
  deal_id: null,
  deal_name: null,
  organization_name: "Northwind Ltd",
  ...links,
};

export const moved: Activity = {
  id: 13,
  type: "stage_change",
  description: "Moved from Qualified to Proposal",
  occurred_at: "2026-11-18T11:00:00",
  follow_up_date: null,
  done: false,
  contact_id: null,
  contact_name: null,
  deal_id: 3,
  deal_name: "Warehouse rollout",
  organization_name: "Northwind Ltd",
  ...links,
  from_stage: "qualified",
  to_stage: "proposal",
  // Whoever moved the deal (spec 2.2.4).
  created_by_name: "Maya Collins",
  updated_by_name: "Maya Collins",
};

export const northwindDetail: OrganizationDetail = {
  ...northwind,
  contacts: [grace].map(({ id, name, email, phone, job_title, status }) => ({
    id,
    name,
    email,
    phone,
    job_title,
    status,
  })),
  deals: [rollout, renewal].map(
    ({ id, name, stage, value, probability, close_date, contact_id, contact_name }) => ({
      id,
      name,
      stage,
      value,
      probability,
      close_date,
      contact_id,
      contact_name,
    }),
  ),
};

export const graceDetail: ContactDetail = {
  ...grace,
  organization: { id: 1, name: "Northwind Ltd" },
  deals: [rollout].map(
    ({ id, name, stage, value, probability, close_date, organization_id, organization_name }) => ({
      id,
      name,
      stage,
      value,
      probability,
      close_date,
      organization_id,
      organization_name,
    }),
  ),
};

export const rolloutDetail: DealDetail = {
  ...rollout,
  organization: { id: 1, name: "Northwind Ltd" },
  contact: { id: 7, name: "Grace Liu", email: grace.email, phone: grace.phone },
};

const MONTHS = [
  "2025-12",
  "2026-01",
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
];

export const dashboard: Dashboard = {
  today: TODAY,
  months: MONTHS.map((month, i) => ({
    month,
    won_value: 10000,
    won_count: 1,
    lost_count: i % 2,
    lost_value: (i % 2) * 5000,
    running_total: 10000 * (i + 1),
  })),
  revenue: {
    total: 120000,
    deals_won: 12,
    deals_lost: 6,
    win_rate: 12 / 18,
    this_month: 11000,
    last_month: 10000,
    change_pct: 10,
    monthly_average: 10000,
  },
  pipeline: {
    count: 4,
    value: 108500,
    expected: 52750,
    stages: [
      { stage: "new", count: 1, value: 10000, expected: 1000, probability: 10 },
      { stage: "qualified", count: 1, value: 20000, expected: 5000, probability: 25 },
      { stage: "proposal", count: 1, value: 48500, expected: 24250, probability: 50 },
      { stage: "negotiation", count: 1, value: 30000, expected: 22500, probability: 75 },
    ],
  },
  funnel: [
    { stage: "new", count: 20, value: 400000, carried_on_pct: 75 },
    { stage: "qualified", count: 15, value: 300000, carried_on_pct: 50 },
    { stage: "proposal", count: 8, value: 150000, carried_on_pct: 60 },
    { stage: "negotiation", count: 5, value: 90000, carried_on_pct: 50 },
    { stage: "won", count: 3, value: 45000, carried_on_pct: null },
  ],
  follow_ups: { overdue: [], today: [], upcoming: [call] },
  recent: [call, note, moved],
};
