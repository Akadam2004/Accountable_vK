import { useLayoutEffect, useRef } from "react";

/**
 * Remembers what had focus when a dialog opened, and gives it back when it closes.
 * Radix only does this for its own trigger, and our dialogs open from many places.
 */
export function useReturnFocus(open: boolean) {
  const returnTo = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (
      open &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
    ) {
      returnTo.current = document.activeElement;
    }
  }, [open]);
  return (event: Event) => {
    const target = returnTo.current;
    if (target && target.isConnected) {
      event.preventDefault();
      target.focus();
    }
  };
}
