import { describe, expect, it } from "vitest";
import { Echoes } from "./echoes";

describe("Echoes", () => {
  it("recognises our own values arriving late, in order", () => {
    const echoes = new Echoes();
    echoes.sent("n");
    echoes.sent("ne");
    echoes.sent("neg");
    expect(echoes.isEcho("n")).toBe(true);
    expect(echoes.waiting).toBe(true);
    expect(echoes.isEcho("neg")).toBe(true);
    expect(echoes.waiting).toBe(false);
  });

  it("takes a value we never sent as a change from elsewhere, and forgets what was waiting", () => {
    const echoes = new Echoes();
    echoes.sent("ne");
    expect(echoes.isEcho("")).toBe(false);
    expect(echoes.waiting).toBe(false);
    expect(echoes.isEcho("ne")).toBe(false);
  });
});
