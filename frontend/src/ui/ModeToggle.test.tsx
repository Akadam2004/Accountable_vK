import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MODE_KEY } from "../lib/colourMode";
import { renderWithProviders } from "../test/render";
import { ModeToggle } from "./ModeToggle";

const root = document.documentElement;

function renderToggle() {
  renderWithProviders(<ModeToggle />);
  return userEvent.setup();
}

describe("ModeToggle", () => {
  it("switches to dark mode and back, keeping focus on itself", async () => {
    const user = renderToggle();
    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));

    const toLight = screen.getByRole("button", { name: "Switch to light mode" });
    expect(root).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(MODE_KEY)).toBe("dark");
    expect(toLight).toHaveFocus();

    await user.click(toLight);
    expect(root).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(MODE_KEY)).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveFocus();
  });

  it("offers light mode when the page is already dark", () => {
    root.dataset.theme = "dark";
    renderToggle();
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });

  it("works from the keyboard with Enter and with Space", async () => {
    const user = renderToggle();
    await user.tab();
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Switch to dark mode");

    await user.keyboard("{Enter}");
    expect(root).toHaveAttribute("data-theme", "dark");
    await user.keyboard(" ");
    expect(root).not.toHaveAttribute("data-theme");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveFocus();
  });
});
