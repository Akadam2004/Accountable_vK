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

// Colours are the tokens in styles/tokens.css, so they follow the light or dark mode (spec 3.5).
const MIDNIGHT = "var(--midnight)";

export type StageColours = {
  /** Fills: bars, areas, card accents. */
  fill: string;
  /** The pill: its background and its text, which pass AA at badge size. */
  pill: string;
  pillText: string;
};

export const STAGE_COLOURS: Record<Stage, StageColours> = {
  new: { fill: "var(--sea-green)", pill: "var(--sea-green)", pillText: MIDNIGHT },
  qualified: { fill: "var(--marigold)", pill: "var(--marigold)", pillText: MIDNIGHT },
  proposal: { fill: "var(--coral)", pill: "var(--coral)", pillText: MIDNIGHT },
  // White on brand Cerulean is 3.96:1, too faint for small text, so the pill uses the darker shade.
  negotiation: {
    fill: "var(--cerulean)",
    pill: "var(--cerulean-strong)",
    pillText: "var(--on-strong)",
  },
  // Midnight with white text, or Sea Mist with Midnight text in dark mode (C14).
  won: { fill: "var(--won)", pill: "var(--won)", pillText: "var(--on-won)" },
  lost: { fill: "var(--lost)", pill: "var(--lost)", pillText: MIDNIGHT },
};

/** The funnel's band after each open stage is in that stage's tint (spec 4.6). */
export const STAGE_TINTS: Record<OpenStage, string> = {
  new: "var(--tint-new)",
  qualified: "var(--tint-qualified)",
  proposal: "var(--tint-proposal)",
  negotiation: "var(--tint-negotiation)",
};

export const STATUS_NAMES: Record<Status, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export const STATUSES: Status[] = ["lead", "qualified", "customer"];

/** Lead in Cerulean, Qualified in Marigold, Customer in Sea Green (spec 4.5). */
export const STATUS_COLOURS: Record<Status, { background: string; color: string }> = {
  lead: { background: "var(--cerulean-strong)", color: "var(--on-strong)" },
  qualified: { background: "var(--marigold)", color: MIDNIGHT },
  customer: { background: "var(--sea-green)", color: MIDNIGHT },
};

export function isOpen(stage: Stage): stage is OpenStage {
  return stage !== "won" && stage !== "lost";
}

export function isClosed(stage: Stage): boolean {
  return stage === "won" || stage === "lost";
}

export const stageRank = (stage: Stage) => STAGES.indexOf(stage);
