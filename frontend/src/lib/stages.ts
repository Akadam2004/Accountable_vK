// Stage names, order, usual probabilities and colours (spec 2.1e, 4.2, C3).
// Used by the badges, deals, pipeline, timeline and dashboard.

export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type OpenStage = "new" | "qualified" | "proposal" | "negotiation";
export type Status = "lead" | "qualified" | "customer";

export const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: OpenStage[] = ["new", "qualified", "proposal", "negotiation"];
export const FUNNEL_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won"];

export const STAGE_NAMES: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const DEFAULT_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

const MIDNIGHT = "#073B4C";
const WHITE = "#FFFFFF";

export type StageColours = {
  /** Fills: bars, areas, card accents. */
  fill: string;
  /** Text, thin lines and icons, dark enough for WCAG AA on white. */
  text: string;
  /** The funnel's bands. */
  tint: string;
  /** The pill: its background and its text, which pass AA at badge size. */
  pill: string;
  pillText: string;
};

export const STAGE_COLOURS: Record<Stage, StageColours> = {
  new: { fill: "#06D6A0", text: "#037A5C", tint: "#CDF7EC", pill: "#06D6A0", pillText: MIDNIGHT },
  qualified: {
    fill: "#FFC145",
    text: "#8A5D00",
    tint: "#FFEFCC",
    pill: "#FFC145",
    pillText: MIDNIGHT,
  },
  proposal: {
    fill: "#F78C6B",
    text: "#B04A2C",
    tint: "#FDE2D9",
    pill: "#F78C6B",
    pillText: MIDNIGHT,
  },
  // White on brand Cerulean is 3.96:1, too faint for small text, so the pill uses the darker shade.
  negotiation: {
    fill: "#118AB2",
    text: "#0E7396",
    tint: "#CFE8F0",
    pill: "#0E7396",
    pillText: WHITE,
  },
  won: { fill: MIDNIGHT, text: MIDNIGHT, tint: "#CDD8DB", pill: MIDNIGHT, pillText: WHITE },
  lost: { fill: "#9DB0B6", text: "#4F6E79", tint: "#E6ECEE", pill: "#9DB0B6", pillText: MIDNIGHT },
};

export const STATUS_NAMES: Record<Status, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export const STATUSES: Status[] = ["lead", "qualified", "customer"];

/** Lead in Cerulean, Qualified in Marigold, Customer in Sea Green (spec 4.5). */
export const STATUS_COLOURS: Record<Status, { background: string; color: string }> = {
  lead: { background: "#0E7396", color: WHITE },
  qualified: { background: "#FFC145", color: MIDNIGHT },
  customer: { background: "#06D6A0", color: MIDNIGHT },
};

export function isOpen(stage: Stage): stage is OpenStage {
  return stage !== "won" && stage !== "lost";
}

export function isClosed(stage: Stage): boolean {
  return stage === "won" || stage === "lost";
}

export const stageRank = (stage: Stage) => STAGES.indexOf(stage);
