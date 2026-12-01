import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { session } from "../lib/session";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import { Logo } from "../ui/Logo";
import "./signIn.css";
import { StandInSignIn } from "./StandInSignIn";

// Only the development server's code has stand-in sign-in, so a build leaves it out (C18).
const StandIn = import.meta.env.DEV ? StandInSignIn : null;

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email."),
  password: z.string().min(1, "Enter your password."),
});

type Values = z.input<typeof schema>;

type Props = {
  /** The session couldn't be renewed, or the API refused it (spec U3). */
  ended: boolean;
  /** Stand-in sign-in is on (spec U8). */
  standIn: boolean;
};

/** The sign-in screen (spec U2, U3, U8, 4.6 Sign-in): one panel, with no sidebar or top bar. */
export function SignInPage({ ended, standIn }: Props) {
  return (
    <main className="sign-in">
      <div className="panel sign-in__panel">
        <div className="sign-in__brand">
          <Logo />
          <span>Accountable</span>
        </div>
        <h1>Sign in</h1>
        {ended && <p className="muted">Your session has ended. Sign in again.</p>}
        {standIn && StandIn ? <StandIn /> : <PasswordSignIn />}
      </div>
    </main>
  );
}

function PasswordSignIn() {
  const [problem, setProblem] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  // Focus starts in Email (spec 4.6 Sign-in).
  useEffect(() => document.getElementById("sign-in-email")?.focus(), []);

  // A wrong password keeps what was typed, so the email is still there to try again.
  const submit = handleSubmit(async ({ email, password }) => {
    setProblem(null);
    try {
      await session.signIn(email.trim(), password);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't sign in. Try again.");
    }
  });

  return (
    <>
      <form className="form sign-in__form" onSubmit={submit} noValidate>
        {problem && (
          <p className="form-error" role="alert">
            {problem}
          </p>
        )}
        <Field id="sign-in-email" label="Email" error={errors.email?.message}>
          {(control) => (
            <input
              className="input"
              type="email"
              autoComplete="username"
              {...control}
              {...register("email")}
            />
          )}
        </Field>
        <Field id="sign-in-password" label="Password" error={errors.password?.message}>
          {(control) => (
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              {...control}
              {...register("password")}
            />
          )}
        </Field>
        <Button type="submit" variant="primary" className="sign-in__submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in" : "Sign in"}
        </Button>
      </form>
      <p className="muted sign-in__help">
        Need an account? Ask whoever looks after Accountable for your team.
      </p>
    </>
  );
}
