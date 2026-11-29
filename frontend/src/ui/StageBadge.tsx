import { STAGE_COLOURS, STAGE_NAMES, type Stage } from "../lib/stages";

/** A pill in the stage's colour with its name, so colour never stands alone (C13). */
export function StageBadge({ stage }: { stage: Stage }) {
  const colours = STAGE_COLOURS[stage];
  return (
    <span className="badge" style={{ background: colours.pill, color: colours.pillText }}>
      {STAGE_NAMES[stage]}
    </span>
  );
}
