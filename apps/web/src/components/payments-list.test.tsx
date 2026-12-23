import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PaymentView } from "@/lib/payments-api";
import { PaymentsList } from "./payments-list";

const base: PaymentView = {
  id: "p1",
  policy_number: "POL-1",
  holder_name: "Ada Holder",
  currency: "USD",
  amount_cents: 25_000,
  due_date: "2026-12-20",
  status: "due",
  days_overdue: 0,
  outstanding_cents: 25_000,
  confirmation_available: false,
};
const overdue: PaymentView = {
  ...base,
  id: "p2",
  due_date: "2026-12-10",
  status: "overdue",
  days_overdue: 5,
  outstanding_cents: 12_500,
};
const paid: PaymentView = {
  ...base,
  id: "p3",
  due_date: "2026-11-10",
  status: "paid",
  outstanding_cents: 0,
  confirmation_available: true,
};

describe("Payments list", () => {
  it("shows amount, due date and status of an upcoming payment", () => {
    render(<PaymentsList payments={[base]} />);
    expect(screen.getByText("$250.00")).toBeInTheDocument();
    expect(screen.getByText("20 Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("Due")).toBeInTheDocument();
    expect(screen.queryByText("Overdue")).toBeNull();
  });

  it("lists payment history with a Paid badge", () => {
    render(<PaymentsList payments={[paid]} />);
    expect(screen.getByRole("heading", { name: "Payment history" })).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
  });

  it("flags an overdue payment with days, original due date and outstanding amount", () => {
    render(<PaymentsList payments={[overdue]} />);
    expect(screen.getByText("Overdue")).toHaveClass("badge-danger");
    expect(screen.getByText("5 days overdue")).toBeInTheDocument();
    expect(screen.getByText("10 Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("$125.00")).toBeInTheDocument();
  });

  it("says 1 day overdue in the singular", () => {
    render(<PaymentsList payments={[{ ...overdue, days_overdue: 1 }]} />);
    expect(screen.getByText("1 day overdue")).toBeInTheDocument();
  });

  it("shows nothing due when there is no upcoming or overdue payment", () => {
    render(<PaymentsList payments={[paid]} />);
    expect(screen.getByText(/nothing due/i)).toBeInTheDocument();
  });

  it("shows no nothing-due message for an overdue-only policy", () => {
    render(<PaymentsList payments={[overdue]} />);
    expect(screen.getByText("5 days overdue")).toBeInTheDocument();
    expect(screen.queryByText(/nothing due/i)).not.toBeInTheDocument();
  });

  it("links a confirmation only for a paid payment", () => {
    render(<PaymentsList payments={[paid, base]} />);
    const links = screen.getAllByRole("link", { name: /view confirmation/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/payments/p3/confirmation");
  });

  it("offers no way to pay online", () => {
    render(<PaymentsList payments={[base, overdue]} />);
    expect(screen.queryByRole("button", { name: /pay/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /pay now|pay online/i })).not.toBeInTheDocument();
  });
});
