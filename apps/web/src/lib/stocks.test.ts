import { describe, expect, it } from "vitest";
import {
  formatAsOf,
  formatChange,
  formatPrice,
  formatVolume,
  isHistoryRange,
  RANGES,
} from "./stocks";

describe("stocks formatters", () => {
  it("formats a price as USD", () => {
    expect(formatPrice(232.48)).toBe("$232.48");
    expect(formatPrice(1234.5)).toBe("$1,234.50");
  });

  it("formats volume in K, M and B", () => {
    expect(formatVolume(18_400_000)).toBe("18.4M");
    expect(formatVolume(52_700_000)).toBe("52.7M");
    expect(formatVolume(6_100)).toBe("6.1K");
    expect(formatVolume(2_000_000_000)).toBe("2B");
    expect(formatVolume(950)).toBe("950");
  });

  it("formats as-of in Eastern time, winter and summer", () => {
    expect(formatAsOf("2026-12-22T21:00:00Z")).toBe("22 Dec 2026, 4:00 PM ET");
    expect(formatAsOf("2026-12-22T14:42:00Z")).toBe("22 Dec 2026, 9:42 AM ET");
    expect(formatAsOf("2026-07-01T13:30:00Z")).toBe("1 Jul 2026, 9:30 AM ET");
  });

  it("formats a change with direction in words", () => {
    expect(formatChange(-0.84, -0.36)).toEqual({ direction: "down", text: "Down −0.84 (−0.36%)" });
    expect(formatChange(0.59, 0.25)).toEqual({ direction: "up", text: "Up +0.59 (+0.25%)" });
    expect(formatChange(0, 0).direction).toBe("flat");
  });

  it("knows the five chart ranges", () => {
    expect(RANGES.map((r) => r.id)).toEqual(["1D", "1W", "1M", "1Y", "5Y"]);
    expect(isHistoryRange("1M")).toBe(true);
    expect(isHistoryRange("10Y")).toBe(false);
  });
});
