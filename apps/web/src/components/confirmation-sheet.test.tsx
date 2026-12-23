import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConfirmationSheet } from "./confirmation-sheet";

describe("Confirmation sheet", () => {
  it("renders every confirmation field", () => {
    render(
      <ConfirmationSheet
        confirmation={{
          receipt_number: "RCT-00001",
          client_name: "Ada Holder",
          policy_number: "POL-1001",
          amount_cents: 25_000,
          currency: "USD",
          paid_date: "2026-10-18",
          method: "Card",
          transaction_reference: "TXN-00000001",
          status: "Paid",
          issued_at: "2026-10-18T10:00:00Z",
        }}
      />,
    );
    for (const text of [
      "RCT-00001",
      "Ada Holder",
      "POL-1001",
      "$250.00",
      "18 Oct 2026",
      "Card",
      "TXN-00000001",
      "Paid",
      "18 Oct 2026, 10:00 UTC",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });
});
