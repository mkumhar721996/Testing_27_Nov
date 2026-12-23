import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));
vi.mock("@/lib/payments-api", () => ({ fetchPayments: async () => [] }));

import PaymentsPage from "./page";

describe("Payments page", () => {
  it("shows the title and the nothing due message", async () => {
    render(await PaymentsPage());
    expect(screen.getByRole("heading", { name: "Payments" })).toBeInTheDocument();
    expect(screen.getByText(/nothing due/i)).toBeInTheDocument();
  });
});
