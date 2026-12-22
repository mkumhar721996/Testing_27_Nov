import { describe, expect, it } from "vitest";
import { formatAsOf, formatMoney, formatPercent } from "./market-format";

describe("market format", () => {
  it("formats a time in New York with an ET suffix", () => {
    expect(formatAsOf("2026-12-09T15:45:00Z")).toBe("9 Dec 2026, 10:45 AM ET");
    expect(formatAsOf("2026-12-08T21:00:00Z")).toBe("8 Dec 2026, 4:00 PM ET");
  });

  it("formats percentages with a sign", () => {
    expect(formatPercent(-0.37)).toBe("−0.37%");
    expect(formatPercent(12.41)).toBe("+12.41%");
  });

  it("formats US dollars", () => {
    expect(formatMoney(341.5)).toBe("$341.50");
  });
});
