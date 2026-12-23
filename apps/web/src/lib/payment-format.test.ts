import { describe, expect, it } from "vitest";
import { daysOverdueLabel, formatDate, formatDateTime, formatMoney } from "./payment-format";

describe("payment format", () => {
  it("formats money, dates and overdue labels", () => {
    expect(formatMoney(25_000, "USD")).toBe("$250.00");
    expect(formatDate("2026-12-10")).toBe("10 Dec 2026");
    expect(formatDateTime("2026-10-18T10:00:00Z")).toBe("18 Oct 2026, 10:00 UTC");
    expect(daysOverdueLabel(5)).toBe("5 days overdue");
    expect(daysOverdueLabel(1)).toBe("1 day overdue");
  });
});
