import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { session } from "../lib/session";
import { renderWithProviders } from "../test/render";
import { SignInPage } from "./SignInPage";

afterEach(() => session.signOut());

function setup(props: Partial<Parameters<typeof SignInPage>[0]> = {}) {
  renderWithProviders(<SignInPage ended={false} standIn={false} {...props} />);
  return userEvent.setup();
}

describe("the sign-in screen (spec U2)", () => {
  it("starts in Email, with the line about getting an account (spec 4.6)", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(
      screen.getByText("Need an account? Ask whoever looks after Accountable for your team."),
    ).toBeVisible();
  });

  it("needs both fields", async () => {
    const signIn = vi.spyOn(session, "signIn");
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter your email.");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password.");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("reads Signing in, and can't be pressed again, while it checks", async () => {
    let finish: () => void = () => {};
    const signIn = vi
      .spyOn(session, "signIn")
      .mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const user = setup();
    await user.type(screen.getByLabelText("Email"), " alex@example.com ");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const button = screen.getByRole("button", { name: "Signing in" });
    expect(button).toBeDisabled();
    expect(signIn).toHaveBeenCalledWith("alex@example.com", "secret");
    finish();
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("keeps the email after a wrong password, and says so", async () => {
    vi.spyOn(session, "signIn").mockRejectedValue(
      new Error("That email and password don't match."),
    );
    const user = setup();
    await user.type(screen.getByLabelText("Email"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match.",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("alex@example.com");
  });

  it("says when the session has ended, not as an error (spec U3)", () => {
    setup({ ended: true });
    expect(screen.getByText("Your session has ended. Sign in again.")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("with stand-in sign-in on (spec U8)", () => {
  it("shows the line about this copy and one button, and no fields", () => {
    setup({ standIn: true });
    expect(
      screen.getByText("This copy runs on this computer with sample data. No password needed."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Sign in as Alex Morgan" })).toHaveFocus();
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.queryByLabelText("Password")).toBeNull();
  });

  it("signs in as Alex Morgan, and says when it can't", async () => {
    const signIn = vi
      .spyOn(session, "signInAsStandIn")
      .mockRejectedValueOnce(new Error("Couldn't reach Accountable."))
      .mockResolvedValueOnce(undefined);
    const user = setup({ standIn: true });
    await user.click(screen.getByRole("button", { name: "Sign in as Alex Morgan" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach Accountable.");
    await user.click(screen.getByRole("button", { name: "Sign in as Alex Morgan" }));
    expect(signIn).toHaveBeenCalledTimes(2);
  });
});
