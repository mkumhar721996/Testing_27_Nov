import { describe, expect, it } from "vitest";
import { formatAsOf, formatChange, formatPrice, formatVolume } from "./stocks";

describe("stocks formatters", () => {
  it("formats a price as USD", () => {
    expect(formatPrice(232.48)).toBe("$232.48");
    expect(formatPrice(1234.5)).toBe("$1,234.50");
  });

  it("formats volume with a magnitude suffix", () => {
    expect(formatVolume(18_400_000)).toBe("18.4M");
    expect(formatVolume(6_100_000)).toBe("6.1M");
    expect(formatVolume(52_700)).toBe("52.7K");
    expect(formatVolume(1_250_000_000)).toBe("1.3B");
    expect(formatVolume(950)).toBe("950");
  });

  it("formats an instant in Eastern time", () => {
    expect(formatAsOf("2026-12-22T21:00:00Z")).toBe("22 Dec 2026, 4:00 PM ET");
    expect(formatAsOf("2026-12-22T14:42:00Z")).toBe("22 Dec 2026, 9:42 AM ET");
  });

  it("formats a change with direction text, sign and percent", () => {
    expect(formatChange(-0.84, -0.36)).toEqual({ up: false, text: "Down −0.84 (−0.36%)" });
    expect(formatChange(0.59, 0.25)).toEqual({ up: true, text: "Up +0.59 (+0.25%)" });
  });
});
