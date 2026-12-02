import { Check, Download, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useId, useState, useSyncExternalStore } from "react";
import { useExportAll } from "../features/export/api";
import { choose, currentChoice, subscribe, type Choice } from "../lib/colourMode";
import { session } from "../lib/session";
import { useToast } from "../ui/Toaster";
import { Tooltip } from "../ui/Tooltip";
import { useMe } from "./me";
import "./userMenu.css";

const THEMES: { choice: Choice; label: string; Icon: typeof Sun }[] = [
  { choice: "light", label: "Light", Icon: Sun },
  { choice: "dark", label: "Dark", Icon: Moon },
  { choice: "system", label: "System", Icon: Monitor },
];

const isChoice = (value: string): value is Choice => THEMES.some((t) => t.choice === value);

/**
 * The round button with the signed-in person's initials, at the right end of the top bar, and
 * its menu: who's signed in, the theme, Export all data and Sign out (spec U9, M1, E2, E6, U4,
 * 4.5). Radix gives it the arrow keys, Enter, Space and Escape, with the focus going back to the
 * button.
 *
 * The rows take the focus as the mouse points at them, so the menu notes whether the mouse is in
 * use: then a row shows only its `--hover` fill, not the keyboard's focus ring, and a theme
 * picked with the mouse doesn't send the focus back to the button, where it would show the ring
 * and open the tooltip.
 */
export function UserMenu() {
  const me = useMe().data;
  const choice = useSyncExternalStore(subscribe, currentChoice);
  const [pointer, setPointer] = useState(false);
  const themeLabel = useId();
  const exportAll = useExportAll();
  const toast = useToast();
  if (!me) return null;
  const tooltip = `Menu for ${me.name}`;
  // The name starts with the initials the button shows, so "click AM" works by voice (WCAG 2.5.3).
  const name = `${me.initials}, menu for ${me.name}`;

  return (
    // Not modal: as in the WAI-ARIA menu button pattern, the page stays as it is behind the menu
    // rather than hidden from screen readers while its controls can still take the focus.
    <DropdownMenu.Root modal={false} onOpenChange={() => setPointer(false)}>
      <Tooltip content={tooltip} side="bottom">
        <DropdownMenu.Trigger className="user-menu__button" aria-label={name}>
          {me.initials}
        </DropdownMenu.Trigger>
      </Tooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="user-menu"
          align="end"
          sideOffset={8}
          collisionPadding={8}
          data-pointer={pointer || undefined}
          onPointerMove={() => setPointer(true)}
          onKeyDown={() => setPointer(false)}
          onCloseAutoFocus={(event) => {
            if (pointer) event.preventDefault();
          }}
        >
          <DropdownMenu.Label className="user-menu__who">
            <span className="user-menu__name">{me.name}</span>
            <span className="user-menu__email">{me.email}</span>
          </DropdownMenu.Label>

          <DropdownMenu.Label id={themeLabel} className="user-menu__label user-menu__group">
            Theme
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            aria-labelledby={themeLabel}
            value={choice}
            onValueChange={(value) => {
              if (isChoice(value)) choose(value);
            }}
          >
            {THEMES.map(({ choice: theme, label, Icon }) => (
              <DropdownMenu.RadioItem key={theme} value={theme} className="user-menu__item">
                <Icon size={16} aria-hidden="true" />
                {label}
                <DropdownMenu.ItemIndicator className="user-menu__tick">
                  <Check size={16} aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>

          <DropdownMenu.Item
            className="user-menu__item user-menu__group"
            onSelect={() => {
              // Not again until the file has arrived (spec E6).
              if (exportAll.isPending) return;
              exportAll.mutate(undefined, {
                onSuccess: () => toast("Exported all data"),
                onError: (error) => toast(error.message, "error"),
              });
            }}
          >
            <Download size={16} aria-hidden="true" />
            Export all data
          </DropdownMenu.Item>

          <DropdownMenu.Item
            className="user-menu__item user-menu__group"
            onSelect={() => void session.signOut()}
          >
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
