import { X } from "lucide-react";
import { Toast } from "radix-ui";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Tone = "info" | "error";
type Item = { id: number; message: string; tone: Tone };
type ShowToast = (message: string, tone?: Tone) => void;

const ToastContext = createContext<ShowToast>(() => {});

let nextId = 1;

/** Toasts at the bottom right: "Deal saved", and failures (spec 4.5). */
export function Toaster({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const show = useCallback<ShowToast>((message, tone = "info") => {
    setItems((current) => [...current, { id: nextId++, message, tone }]);
  }, []);
  const dismiss = (id: number) => setItems((current) => current.filter((item) => item.id !== id));

  return (
    <ToastContext.Provider value={show}>
      <Toast.Provider swipeDirection="right" duration={5000} label="Notification">
        {children}
        {items.map((item) => (
          <Toast.Root
            key={item.id}
            className={`toast toast--${item.tone}`}
            type={item.tone === "error" ? "foreground" : "background"}
            onOpenChange={(open) => {
              if (!open) dismiss(item.id);
            }}
          >
            <Toast.Description className="toast__message">{item.message}</Toast.Description>
            <Toast.Close className="icon-btn toast__close" aria-label="Dismiss">
              <X size={14} aria-hidden="true" />
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport className="toast-viewport" />
      </Toast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  return useContext(ToastContext);
}
