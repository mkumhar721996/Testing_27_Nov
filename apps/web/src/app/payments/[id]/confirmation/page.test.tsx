import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));
vi.mock("@/lib/payments-api", () => ({
  fetchConfirmation: async () => ({
    receipt_number: "RCT-00001",
    client_name: "Ada Holder",
    policy_number: "POL-1001",
    amount_cents: 25_000,
    currency: "USD",
    paid_date: "2026-10-18",
    method: "Card",
    transaction_reference: "TXN-1",
    status: "Paid",
    issued_at: "2026-10-18T10:00:00Z",
  }),
}));

import ConfirmationPage from "./page";

describe("Confirmation page", () => {
  it("offers PDF download and print", async () => {
    render(await ConfirmationPage({ params: Promise.resolve({ id: "pay-1" }) }));
    expect(screen.getByRole("link", { name: "Download PDF" })).toHaveAttribute(
      "href",
      "/api/payments/pay-1/confirmation/pdf",
    );
    expect(screen.getByRole("button", { name: "Print" })).toBeInTheDocument();
  });
});
