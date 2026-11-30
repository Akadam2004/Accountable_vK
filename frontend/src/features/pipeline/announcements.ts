// What a screen reader hears while a card is moved (spec N6).

import { STAGE_NAMES, type Stage } from "../../lib/stages";

export type Where = { name: string; stage: Stage; position: number; count: number };

const at = ({ stage, position, count }: Where) =>
  `in ${STAGE_NAMES[stage]}, position ${position} of ${count}`;

export const announce = {
  pickedUp: (w: Where) => `Picked up ${w.name}, ${at(w)}.`,
  movedTo: (w: Where) => `${w.name} is now ${at(w)}.`,
  dropped: (w: Where) => `Dropped ${w.name} ${at(w)}.`,
  cancelled: (w: Where) => `Move cancelled. ${w.name} is back ${at(w)}.`,
};

export const INSTRUCTIONS =
  "To move a deal, press Space to pick it up. Use the arrow keys to move it within its column " +
  "or to another column, then press Space again to drop it, or Escape to cancel. Press Enter to open it.";
