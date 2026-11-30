import { describe, expect, it } from "vitest";
import { dollars, email, MESSAGES, name, percent, website } from "./fields";

const messageOf = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? undefined : result.error?.issues[0].message;

describe("name", () => {
  it("is required, with 'Name is required.'", () => {
    expect(messageOf(name.safeParse(""))).toBe("Name is required.");
    expect(messageOf(name.safeParse("   "))).toBe("Name is required.");
  });

  it("is trimmed", () => {
    expect(name.parse("  Northwind Ltd ")).toBe("Northwind Ltd");
  });
});

describe("email and website", () => {
  it("are checked only when filled in", () => {
    expect(email.parse("")).toBeNull();
    expect(website.parse("  ")).toBeNull();
    expect(email.parse("grace@northwind.com")).toBe("grace@northwind.com");
    expect(website.parse("northwind.com")).toBe("northwind.com");
    expect(website.parse("https://www.northwind.co.uk/about")).toBe(
      "https://www.northwind.co.uk/about",
    );
  });

  it("say what's wrong", () => {
    expect(messageOf(email.safeParse("grace@"))).toBe(MESSAGES.email);
    expect(messageOf(email.safeParse("grace northwind.com"))).toBe(MESSAGES.email);
    expect(messageOf(website.safeParse("not a website"))).toBe(MESSAGES.website);
  });
});

describe("dollars", () => {
  it("is a whole number of 0 or more", () => {
    expect(dollars.parse("48500")).toBe(48500);
    expect(dollars.parse("0")).toBe(0);
    expect(dollars.parse("$48,500")).toBe(48500);
    expect(messageOf(dollars.safeParse("-5"))).toBe(MESSAGES.dollars);
    expect(messageOf(dollars.safeParse("10.5"))).toBe(MESSAGES.dollars);
    expect(messageOf(dollars.safeParse("lots"))).toBe(MESSAGES.dollars);
  });

  it("is required", () => {
    expect(messageOf(dollars.safeParse(""))).toBe("Value is required.");
  });
});

describe("percent", () => {
  it("is a whole number from 0 to 100", () => {
    expect(percent.parse("0")).toBe(0);
    expect(percent.parse("100")).toBe(100);
    expect(percent.parse("60%")).toBe(60);
    expect(messageOf(percent.safeParse("101"))).toBe(MESSAGES.percent);
    expect(messageOf(percent.safeParse("-1"))).toBe(MESSAGES.percent);
    expect(messageOf(percent.safeParse("12.5"))).toBe(MESSAGES.percent);
  });

  it("can be left empty for the stage's usual one", () => {
    expect(percent.parse("")).toBeNull();
  });
});
