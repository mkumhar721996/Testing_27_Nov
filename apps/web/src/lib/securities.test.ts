import { describe, expect, it } from "vitest";
import { toSecurity } from "./securities";

describe("toSecurity", () => {
  it("maps the API's snake_case fields", () => {
    expect(
      toSecurity({ ticker: "SPY", name: "SPDR", security_type: "etf", exchange: "NYSE" }),
    ).toEqual({ ticker: "SPY", name: "SPDR", securityType: "etf", exchange: "NYSE" });
  });
});
