import { useEffect, useRef, useState } from "react";
import { session } from "../lib/session";
import { Button } from "../ui/Button";

/**
 * Stand-in sign-in for `npm run dev`, the end-to-end tests and ui-check (spec U8, C18).
 * `SignInPage` uses it only behind `import.meta.env.DEV`, so the built app leaves it out.
 */
export function StandInSignIn() {
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => button.current?.focus(), []);

  async function signIn() {
    setProblem(null);
    setBusy(true);
    try {
      await session.signInAsStandIn();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't sign in. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="sign-in__form">
      {problem && (
        <p className="form-error" role="alert">
          {problem}
        </p>
      )}
      <p className="muted">This copy runs on this computer with sample data. No password needed.</p>
      <Button
        ref={button}
        variant="primary"
        className="sign-in__submit"
        disabled={busy}
        onClick={signIn}
      >
        Sign in as Alex Morgan
      </Button>
    </div>
  );
}
