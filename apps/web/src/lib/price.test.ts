import { describe, expect, it } from "vitest";
import { validatePrice } from "./price";

describe("validatePrice", () => {
  it("accepts a positive amount with up to two decimals", () => {
    for (const ok of ["89.50", "90", "89.5", ".5", "$90", " 90 "]) {
      expect(validatePrice(ok)).toBeNull();
    }
  });

  it("rejects zero and negative amounts", () => {
    expect(validatePrice("0")).toBe("The price must be more than $0.");
    expect(validatePrice("0.00")).toBe("The price must be more than $0.");
    expect(validatePrice("-5")).toBe("The price must be more than $0.");
  });

  it("rejects non-numeric text", () => {
    for (const bad of ["abc", "", "1e2", "9 0"]) {
      expect(validatePrice(bad)).toBe("Enter the price in numbers only, like 90 or 89.50.");
    }
  });

  it("rejects more than two decimal places", () => {
    expect(validatePrice("89.505")).toBe("Use up to two decimal places, like 89.50.");
  });
});
