import { describe, expect, it } from "vitest";

import { MAX_RECEIPT_BYTES, formatMoney, validateExpense, validateReceipt } from "./expenses";

const MB10 = 10 * 1024 * 1024;

describe("validateReceipt", () => {
  it("accepts a PDF of exactly 10 MB", () => {
    expect(validateReceipt({ name: "a.pdf", size: MB10, type: "application/pdf" })).toBeNull();
    expect(MAX_RECEIPT_BYTES).toBe(MB10);
  });

  it("accepts an image of exactly 10 MB", () => {
    expect(validateReceipt({ name: "a.png", size: MB10, type: "image/png" })).toBeNull();
  });

  it("refuses a file one byte over 10 MB", () => {
    const message = validateReceipt({ name: "big.pdf", size: MB10 + 1, type: "application/pdf" });
    expect(message).toMatch(/^big\.pdf is 10\.0 MB\. Receipts can be up to 10 MB\./);
  });

  it("refuses a file that is neither an image nor a PDF", () => {
    const type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    expect(validateReceipt({ name: "expense-notes.docx", size: 100, type })).toBe(
      "expense-notes.docx is not an image or a PDF. Attach a JPG, PNG or PDF receipt.",
    );
  });
});

describe("validateExpense", () => {
  const valid = { amount: "23.50", date: "2026-12-14", merchant: "Café", categoryId: "c1" };

  it("has no errors when everything but notes is filled", () => {
    expect(validateExpense({ ...valid, notes: "" })).toEqual({});
  });

  it("requires amount, date, merchant and category", () => {
    expect(Object.keys(validateExpense({ amount: "", date: "", merchant: " ", categoryId: "" }))).toEqual([
      "amount",
      "date",
      "merchant",
      "categoryId",
    ]);
  });

  it("rejects zero, negative and three-decimal amounts", () => {
    for (const amount of ["0", "-3", "1.234", "abc"]) {
      expect(validateExpense({ ...valid, amount }).amount).toBeTruthy();
    }
    expect(validateExpense({ ...valid, amount: "12" }).amount).toBeUndefined();
  });
});

describe("formatMoney", () => {
  it("formats an amount in the organization's currency", () => {
    expect(formatMoney("23.5", "EUR")).toContain("23.50");
  });
});
