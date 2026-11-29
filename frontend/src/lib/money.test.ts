import { describe, expect, it } from "vitest";
import { expectedRevenue, formatMoney, formatMoneyShort } from "./money";

describe("formatMoney", () => {
  it("shows the full amount with $ and thousands separators", () => {
    expect(formatMoney(48500)).toBe("$48,500");
    expect(formatMoney(0)).toBe("$0");
    expect(formatMoney(1234567)).toBe("$1,234,567");
  });

  it("rounds to whole dollars", () => {
    expect(formatMoney(314650.4)).toBe("$314,650");
    expect(formatMoney(7.5)).toBe("$8");
  });
});

describe("formatMoneyShort", () => {
  it("uses M, K or plain dollars", () => {
    expect(formatMoneyShort(1_200_000)).toBe("$1.2M");
    expect(formatMoneyShort(48_500)).toBe("$48.5K");
    expect(formatMoneyShort(900)).toBe("$900");
    expect(formatMoneyShort(0)).toBe("$0");
  });

  it("never shows .0", () => {
    expect(formatMoneyShort(2_000_000)).toBe("$2M");
    expect(formatMoneyShort(74_000)).toBe("$74K");
    expect(formatMoneyShort(140_000)).toBe("$140K");
  });

  it("matches the mockup's figures", () => {
    expect(formatMoneyShort(7_400)).toBe("$7.4K");
    expect(formatMoneyShort(82_500)).toBe("$82.5K");
    expect(formatMoneyShort(189_750)).toBe("$189.8K");
    expect(formatMoneyShort(650)).toBe("$650");
  });

  it("moves up a unit when rounding reaches it", () => {
    expect(formatMoneyShort(999_950)).toBe("$1M");
    expect(formatMoneyShort(999.6)).toBe("$1K");
  });
});

describe("expectedRevenue", () => {
  it("sums value × probability exactly, rounding only for display", () => {
    const deals = [
      { value: 333, probability: 25 }, // $83.25
      { value: 333, probability: 25 }, // $83.25
      { value: 1001, probability: 10 }, // $100.10
    ];
    expect(expectedRevenue(deals)).toBeCloseTo(266.6, 10);
    expect(formatMoney(expectedRevenue(deals))).toBe("$267");
    // Rounding each deal first would give $83 + $83 + $100 = $266.
  });

  it("matches the mockup's board total", () => {
    const open = [
      ...[18000, 6500, 9000, 24000, 12000, 4500].map((value) => ({ value, probability: 10 })),
      ...[42000, 36000, 28000, 15000, 19000].map((value) => ({ value, probability: 25 })),
      ...[64000, 22000, 48000, 31000].map((value) => ({ value, probability: 50 })),
      ...[120000, 55000, 78000].map((value) => ({ value, probability: 75 })),
    ];
    expect(formatMoney(expectedRevenue(open))).toBe("$314,650");
  });

  it("is 0 with no deals", () => {
    expect(expectedRevenue([])).toBe(0);
  });
});
