import { AlertDialog } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "./Button";
import { useReturnFocus } from "./useReturnFocus";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
};

/** A centred question with Cancel and a destructive button. Focus starts on Cancel (spec 4.5). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  busy,
}: Props) {
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay overlay--centre" />
        <AlertDialog.Content className="confirm" onCloseAutoFocus={onCloseAutoFocus}>
          <AlertDialog.Title className="confirm__title">{title}</AlertDialog.Title>
          {/* A div, so the description can hold a refused delete's message and Reload. */}
          <AlertDialog.Description asChild>
            <div className="confirm__description">{description}</div>
          </AlertDialog.Description>
          <div className="confirm__actions">
            <AlertDialog.Cancel asChild>
              <Button>Cancel</Button>
            </AlertDialog.Cancel>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
