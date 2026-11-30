import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { useReturnFocus } from "./useReturnFocus";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
};

/** A 480px form panel from the right, so the table stays in view (spec 4.5). */
export function SidePanel({ open, onOpenChange, title, description, children }: Props) {
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="side-panel" onCloseAutoFocus={onCloseAutoFocus}>
          <div className="side-panel__head">
            <Dialog.Title className="side-panel__title">{title}</Dialog.Title>
          </div>
          <Dialog.Description
            className={description ? "side-panel__description muted" : "visually-hidden"}
          >
            {description ?? title}
          </Dialog.Description>
          <div className="side-panel__body">{children}</div>
          {/* Last in the tab order, so focus starts on the form's first field. */}
          <Dialog.Close className="icon-btn side-panel__close" aria-label="Close">
            <X size={18} aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
