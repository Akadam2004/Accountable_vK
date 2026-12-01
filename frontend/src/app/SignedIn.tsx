import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { session } from "../lib/session";
import { useMe } from "./me";
import { SignInPage } from "./SignInPage";

/**
 * The gate (spec U1, U3, U4): signed out, every address shows the sign-in screen, and
 * signing in shows the page that was asked for, at the same address.
 */
export function SignedIn({ children }: { children: ReactNode }) {
  const status = useSyncExternalStore(session.subscribe, session.status);
  const queryClient = useQueryClient();

  // Nothing the last person saw stays in memory once their session ends (U4, 3.4).
  useEffect(() => {
    if (status === "signed-out" || status === "ended") queryClient.clear();
  }, [status, queryClient]);

  if (status === "starting") return null;
  if (status !== "signed-in") {
    return <SignInPage ended={status === "ended"} standIn={session.standIn} />;
  }
  return <WithMe>{children}</WithMe>;
}

/** Waits for `/me`, which sets the team's time zone, so every date shows the team's day. */
function WithMe({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return null;
  if (me.isError) return <p className="muted loading">{me.error.message}</p>;
  return children;
}
