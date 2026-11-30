import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { currentMode, setMode, type Mode } from "../lib/colourMode";
import { IconButton } from "./Button";
import { Tooltip } from "./Tooltip";

const NEXT: Record<Mode, { mode: Mode; name: string; Icon: typeof Moon }> = {
  light: { mode: "dark", name: "Switch to dark mode", Icon: Moon },
  dark: { mode: "light", name: "Switch to light mode", Icon: Sun },
};

/** Switches between light and dark mode, at the far right of every page's header row (spec 4.5, M1). */
export function ModeToggle() {
  // Only one page, so one toggle, is on screen at a time: reading the page's mode once is enough.
  const [mode, setCurrent] = useState(currentMode);
  const { mode: next, name, Icon } = NEXT[mode];
  return (
    <Tooltip content={name}>
      <IconButton
        label={name}
        className="mode-toggle"
        onClick={() => {
          setMode(next);
          setCurrent(next);
        }}
      >
        <Icon size={18} aria-hidden="true" />
      </IconButton>
    </Tooltip>
  );
}
